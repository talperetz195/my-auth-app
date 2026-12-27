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
    new_user = supabase.table("users").insert({
        "email": email,
        "password_hash": password_hash
    }).execute()

    # מחזירים את המזהה כדי שהלקוח ישמור אותו (נכנסים מיד אחרי ההרשמה)
    return {
        "message": "ההרשמה הושלמה בהצלחה!",
        "user_id": new_user.data[0]["id"],
        "role": "couple",
    }


# בדיקה שבקשת הספק אושרה. אם לא, ההתחברות נחסמת עם הודעה מתאימה
def check_supplier_approved(user_id: int):
    result = (
        supabase.table("suppliers")
        .select("status, rejection_reason")
        .eq("user_id", user_id)
        .execute()
    )
    supplier = result.data[0] if result.data else None
    if supplier is None:
        raise HTTPException(status_code=403, detail="לא נמצאה בקשת הצטרפות לחשבון הספק")

    if supplier["status"] == "rejected":
        reason = (supplier.get("rejection_reason") or "").strip()
        detail = "בקשת ההצטרפות נדחתה"
        if reason:
            detail += f". סיבה: {reason}"
        raise HTTPException(status_code=403, detail=detail)

    if supplier["status"] != "approved":
        raise HTTPException(status_code=403, detail="הבקשה שלך עדיין ממתינה לאישור מנהל המערכת")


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

    # ספק יכול להתחבר רק אחרי שמנהל המערכת אישר את הבקשה שלו (302.6)
    if user.get("role") == "supplier":
        check_supplier_approved(user["id"])

    return {
        "message": f"ברוך הבא, {email}!",
        "user_id": user["id"],
        "role": user.get("role", "couple")
    }
