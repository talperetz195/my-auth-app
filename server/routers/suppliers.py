import re
from datetime import date
from typing import Literal
import bcrypt
from fastapi import APIRouter, Header, HTTPException, Path, Query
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


# ---------- חיפוש ספקים (230) ----------

# הפרטים שמוצגים לזוגות (בלי user_id וסטטוס פנימי)
PUBLIC_SUPPLIER_FIELDS = (
    "id, business_name, contact_name, phone, categories, region, city, description, website"
)

# סטטוסים שבהם הספק לא פנוי בתאריך ('available' לא חוסם)
UNAVAILABLE_STATUSES = ["booked", "blocked"]


# --- נקודת קצה: רשימת ספקים מאושרים, עם סינון אופציונלי לפי תאריך ---
@router.get("/api/suppliers")
def list_suppliers(
    date_param: str | None = Query(None, alias="date", description="תאריך האירוע בפורמט YYYY-MM-DD"),
):
    # 1. בדיקת התאריך (אם נשלח)
    event_date = None
    if date_param is not None:
        if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", date_param):
            raise HTTPException(status_code=400, detail="פורמט תאריך לא תקין. יש להשתמש בפורמט YYYY-MM-DD")
        try:
            event_date = date.fromisoformat(date_param)
        except ValueError:  # למשל 2027-02-30
            raise HTTPException(status_code=400, detail="התאריך שנשלח אינו תאריך קיים")
        if event_date < date.today():
            raise HTTPException(status_code=400, detail="לא ניתן לחפש ספקים לתאריך שכבר עבר")

    # 2. כל הספקים המאושרים
    suppliers = (
        supabase.table("suppliers")
        .select(PUBLIC_SUPPLIER_FIELDS)
        .eq("status", "approved")
        .order("business_name")
        .execute()
    ).data or []

    # 3. בלי תאריך, מחזירים את כולם
    if event_date is None:
        return suppliers

    # 4. עם תאריך, מוציאים ספקים שמשוריינים או חסומים באותו יום
    busy_rows = (
        supabase.table("supplier_availability")
        .select("supplier_id")
        .eq("event_date", event_date.isoformat())
        .in_("status", UNAVAILABLE_STATUSES)
        .execute()
    ).data or []
    busy_ids = {row["supplier_id"] for row in busy_rows}

    return [s for s in suppliers if s["id"] not in busy_ids]


# ---------- דף הבית של הספק המחובר (364.3) ----------

# כמה תאריכים תפוסים קרובים להחזיר
UPCOMING_LIMIT = 5


# זיהוי הספק המחובר: משתמש עם role ספק, שיש לו שורה בטבלת suppliers והוא מאושר.
# כל הזיהוי במקום אחד, כדי שהמעבר העתידי לטוקן (JWT) יהיה שינוי בפונקציה הזו בלבד.
def get_approved_supplier(user_id: int):
    users = supabase.table("users").select("id, role").eq("id", user_id).execute().data
    if not users or users[0].get("role") != "supplier":
        raise HTTPException(status_code=403, detail="אין הרשאה לאזור הספקים")

    rows = (
        supabase.table("suppliers")
        .select(PUBLIC_SUPPLIER_FIELDS + ", status")
        .eq("user_id", user_id)
        .execute()
    ).data
    if not rows:
        raise HTTPException(status_code=404, detail="לא נמצא פרופיל ספק לחשבון זה")

    supplier = rows[0]
    if supplier.get("status") != "approved":
        raise HTTPException(status_code=403, detail="פרופיל הספק עדיין לא אושר")

    supplier.pop("status", None)  # הסטטוס הוא מידע פנימי
    return supplier


# --- נקודת קצה: פרטי הספק המחובר ותאריכים תפוסים קרובים ---
# חייבת להופיע לפני /api/suppliers/{supplier_id}, אחרת "me" ייקרא כמספר
@router.get("/api/suppliers/me")
def get_my_supplier(x_user_id: int = Header(..., alias="x-user-id")):
    supplier = get_approved_supplier(x_user_id)

    upcoming = (
        supabase.table("supplier_availability")
        .select("event_date, status")
        .eq("supplier_id", supplier["id"])
        .gte("event_date", date.today().isoformat())
        .in_("status", UNAVAILABLE_STATUSES)
        .order("event_date")
        .limit(UPCOMING_LIMIT)
        .execute()
    ).data or []

    return {**supplier, "upcoming_unavailable": upcoming}


# ---------- פרופיל ספק (232) ----------

# תמונה אחת בגלריה
class SupplierImage(BaseModel):
    id: int
    image_url: str
    display_order: int


# חבילה אחת של הספק
class SupplierPackage(BaseModel):
    id: int
    name: str
    description: str | None = None
    price: float


# הפרופיל המלא שמוחזר ללקוח
class SupplierProfile(BaseModel):
    id: int
    business_name: str
    contact_name: str
    phone: str
    categories: list[str]
    region: str
    city: str | None = None
    description: str | None = None
    website: str | None = None
    rating: float | None = None
    starting_price: float | None = None
    images: list[SupplierImage]
    packages: list[SupplierPackage]


# --- נקודת קצה: פרופיל מלא של ספק מאושר ---
@router.get("/api/suppliers/{supplier_id}", response_model=SupplierProfile)
def get_supplier_profile(supplier_id: int = Path(ge=1, le=2147483647)):
    # 1. שליפת הספק, רק אם הוא מאושר
    rows = (
        supabase.table("suppliers")
        .select(PUBLIC_SUPPLIER_FIELDS + ", rating, starting_price")
        .eq("id", supplier_id)
        .eq("status", "approved")
        .execute()
    ).data
    if not rows:
        raise HTTPException(status_code=404, detail="הספק לא נמצא")

    # 2. תמונות הגלריה, לפי סדר התצוגה
    images = (
        supabase.table("supplier_images")
        .select("id, image_url, display_order")
        .eq("supplier_id", supplier_id)
        .order("display_order")
        .execute()
    ).data or []

    # 3. החבילות, מהזולה ליקרה
    packages = (
        supabase.table("supplier_packages")
        .select("id, name, description, price")
        .eq("supplier_id", supplier_id)
        .order("price")
        .execute()
    ).data or []

    # 4. תשובה ללקוח
    return {**rows[0], "images": images, "packages": packages}