import os
import re
from typing import Literal, Optional
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from supabase import create_client, Client
from dotenv import load_dotenv
import bcrypt

# טעינת משתני הסביבה מקובץ .env
load_dotenv()

# יצירת אפליקציית FastAPI
app = FastAPI()

# הרשאת הלקוח (React) לדבר עם השרת — CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# התחברות ל-Supabase
supabase_url = os.getenv("SUPABASE_URL")
supabase_key = os.getenv("SUPABASE_KEY")
supabase: Client = create_client(supabase_url, supabase_key)


# הגדרת מבנה הנתונים שמגיע מהלקוח
class UserCredentials(BaseModel):
    email: str
    password: str


# --- נקודת קצה: הרשמה ---
@app.post("/api/register")
def register(credentials: UserCredentials):
    email = credentials.email
    password = credentials.password
    # תקינות מייל וסיסמה
    if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", email):
        raise HTTPException(status_code=400, detail="כתובת אימייל לא תקינה")
    if len(password) < 6:
        raise HTTPException(status_code=400, detail="הסיסמה צריכה להכיל לפחות 6 תווים")

    # בדיקה אם המשתמש כבר קיים
    existing = supabase.table("users").select("id").eq("email", email).execute()
    if existing.data:
        raise HTTPException(status_code=400, detail="המייל כבר רשום במערכת")

    # הצפנת הסיסמה לפני השמירה
    password_hash = bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")

    # שמירה בבסיס הנתונים
    supabase.table("users").insert({
        "email": email,
        "password_hash": password_hash
    }).execute()

    return {"message": "ההרשמה הושלמה בהצלחה!"}


# --- נקודת קצה: כניסה ---
@app.post("/api/login")
def login(credentials: UserCredentials):
    email = credentials.email
    password = credentials.password
    
    # תקינות מייל וסיסמה
    if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", email):
        raise HTTPException(status_code=400, detail="כתובת אימייל לא תקינה")
    if len(password) < 6:
        raise HTTPException(status_code=400, detail="הסיסמה צריכה להכיל לפחות 6 תווים")

    # חיפוש המשתמש בבסיס הנתונים
    result = supabase.table("users").select("*").eq("email", email).execute()

    if not result.data:
        raise HTTPException(status_code=401, detail="מייל או סיסמה שגויים")

    user = result.data[0]

    # אימות הסיסמה מול הגרסה המוצפנת
    password_matches = bcrypt.checkpw(
        password.encode("utf-8"),
        user["password_hash"].encode("utf-8")
    )

    if not password_matches:
        raise HTTPException(status_code=401, detail="מייל או סיסמה שגויים")

    return {
        "message": f"ברוך הבא, {email}!",
        "user_id": user["id"],
        "role": user.get("role", "couple")
    }

# נקודת קצה לבדיקה שהשרת עובד
@app.get("/api/health")
def health_check():
    return {"status": "ok"}


@app.get("/api/hello/{name}")
def hello(name: str):
    return {"message": "hello", "name": name}


# ---------- ספקים ----------

# בדיקת אימייל וסיסמה (אותם כללים כמו בהרשמה ובהתחברות)
def validate_credentials(email: str, password: str):
    if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", email):
        raise HTTPException(status_code=400, detail="כתובת אימייל לא תקינה")
    if len(password) < 6:
        raise HTTPException(status_code=400, detail="הסיסמה צריכה להכיל לפחות 6 תווים")


# התחומים והאזורים המותרים (זהים לאילוצים בטבלת suppliers)
SupplierCategory = Literal[
    "photography", "dj", "design", "makeup", "hair", "venue",
    "bride_guidance", "groom_guidance", "bridal_dresses",
]
SupplierRegion = Literal["north", "center", "jerusalem", "south", "sharon", "shfela"]


# הנתונים שמגיעים מטופס הרשמת ספק
class SupplierRegistration(BaseModel):
    email: str
    password: str
    business_name: str = Field(min_length=1)
    contact_name: str = Field(min_length=1)
    categories: list[SupplierCategory] = Field(min_length=1)  # לפחות תחום אחד
    phone: str = Field(min_length=1)
    region: SupplierRegion
    city: str | None = None
    description: str | None = Field(None, max_length=300)
    website: str | None = None


# --- נקודת קצה: בקשת הצטרפות כספק ---
@app.post("/api/register-supplier")
def register_supplier(data: SupplierRegistration):
    # 1. בדיקת אימייל וסיסמה
    validate_credentials(data.email, data.password)

    # 2. בדיקה שהמייל לא רשום כבר
    existing = supabase.table("users").select("id").eq("email", data.email).execute()
    if existing.data:
        raise HTTPException(status_code=400, detail="המייל כבר רשום במערכת")

    # 3. יצירת משתמש עם תפקיד ספק (השרת קובע את התפקיד, לא הלקוח)
    password_hash = bcrypt.hashpw(data.password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")
    user = supabase.table("users").insert({
        "email": data.email,
        "password_hash": password_hash,
        "role": "supplier",
    }).execute()
    user_id = user.data[0]["id"]

    # 4. שמירת פרטי העסק (הסטטוס נשאר 'pending' מברירת המחדל)
    try:
        supabase.table("suppliers").insert({
            "user_id": user_id,
            "business_name": data.business_name.strip(),
            "contact_name": data.contact_name.strip(),
            "categories": list(dict.fromkeys(data.categories)),  # בלי כפילויות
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

    # 5. תשובה ללקוח
    return {"message": "הבקשה נשלחה וממתינה לאישור מנהל המערכת"}

