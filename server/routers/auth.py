import re
import bcrypt
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from db import supabase

router = APIRouter()


# הגדרת מבנה הנתונים שמגיע מהלקוח
class UserCredentials(BaseModel):
    email: str
    password: str


# --- נקודת קצה: הרשמה ---
@router.post("/api/register")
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
@router.post("/api/login")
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
