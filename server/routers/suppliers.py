from typing import Literal
import bcrypt
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from db import supabase
from utils import validate_credentials

router = APIRouter()


# האזורים המותרים (זהים לאילוצים בטבלת suppliers)
SupplierRegion = Literal["north", "center", "jerusalem", "south", "sharon", "shfela"]


# הנתונים שמגיעים מטופס הרשמת ספק
class SupplierRegistration(BaseModel):
    email: str
    password: str
    business_name: str = Field(min_length=1)
    contact_name: str = Field(min_length=1)
    categories: list[str] = Field(min_length=1)  # תומך גם בתחומים קבועים וגם בטקסט חופשי מ"אחר"
    phone: str = Field(min_length=1)
    region: SupplierRegion
    city: str | None = None
    description: str | None = Field(None, max_length=300)
    website: str | None = None


# --- נקודת קצה: בקשת הצטרפות כספק ---
@router.post("/api/register-supplier")
def register_supplier(data: SupplierRegistration):
    # 1. בדיקת אימייל וסיסמה
    validate_credentials(data.email, data.password)

    # 2. ניקוי ובדיקת תקינות התחומים (כולל פירוט "אחר" עד 9 מילים ו-60 תווים)
    cleaned_categories = []
    for c in data.categories:
        item = c.strip() if c else ""
        if not item or item == "other":
            continue
        if len(item) > 60 or len(item.split()) > 9:
            raise HTTPException(status_code=400, detail="כל תחום עיסוק מוגבל לעד 9 מילים")
        cleaned_categories.append(item)

    if not cleaned_categories:
        raise HTTPException(status_code=400, detail="נא לבחור לפחות תחום אחד או לפרט תחת 'אחר'")

    # 3. בדיקה שהמייל לא רשום כבר
    existing = supabase.table("users").select("id").eq("email", data.email).execute()
    if existing.data:
        raise HTTPException(status_code=400, detail="המייל כבר רשום במערכת")

    # 4. יצירת משתמש עם תפקיד ספק (השרת קובע את התפקיד, לא הלקוח)
    password_hash = bcrypt.hashpw(data.password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")
    user = supabase.table("users").insert({
        "email": data.email,
        "password_hash": password_hash,
        "role": "supplier",
    }).execute()
    user_id = user.data[0]["id"]

    # 5. שמירת פרטי העסק (הסטטוס נשאר 'pending' מברירת המחדל)
    try:
        supabase.table("suppliers").insert({
            "user_id": user_id,
            "business_name": data.business_name.strip(),
            "contact_name": data.contact_name.strip(),
            "categories": list(dict.fromkeys(cleaned_categories)),  # בלי כפילויות
            "phone": data.phone.strip(),
            "region": data.region,
            "city": data.city,
            "description": data.description,
            "website": data.website,
        }).execute()
    except Exception as e:
        print("שגיאה בשמירת ספק:", e)
        # אם השמירה נכשלה, מוחקים את המשתמש כדי שלא יישאר משתמש בלי ספק
        supabase.table("users").delete().eq("id", user_id).execute()
        raise HTTPException(status_code=500, detail="שמירת הבקשה נכשלה, נסו שוב")

    # 6. תשובה ללקוח
    return {"message": "הבקשה נשלחה וממתינה לאישור מנהל המערכת"}
