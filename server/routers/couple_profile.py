import re
from datetime import date, datetime, timezone
from typing import Literal
from fastapi import APIRouter, Header, HTTPException
from pydantic import BaseModel, Field
from db import supabase

router = APIRouter(prefix="/api/couple-profile", tags=["couple-profile"])

# ערכי המגזר המותרים (זהים לאילוץ בטבלת couple_profiles)
CoupleSector = Literal["haredi", "religious", "traditional", "secular", "other"]

# העמודות שמחזירים ללקוח
PROFILE_FIELDS = "partner1_name, partner2_name, partner2_email, wedding_date, sector, city, guest_count"


# הנתונים שמגיעים מטופס פרופיל הזוג
class CoupleProfileData(BaseModel):
    partner1_name: str = Field(min_length=1)
    partner2_name: str = Field(min_length=1)
    partner2_email: str | None = None
    wedding_date: date
    sector: CoupleSector
    city: str | None = None
    guest_count: int | None = Field(None, gt=0)  # אם מולא, חייב להיות חיובי


# בדיקה שהמשתמש קיים ושהוא זוג (ולא ספק או מנהל)
def get_couple_user(user_id: int):
    result = supabase.table("users").select("id, email, role").eq("id", user_id).execute()
    user = result.data[0] if result.data else None
    # כמו ב-login: משתמש בלי role נחשב זוג
    if user is None or (user.get("role") or "couple") != "couple":
        raise HTTPException(status_code=403, detail="אין הרשאה לפרופיל זוג")
    return user


# --- נקודת קצה: שליפת פרופיל הזוג ---
@router.get("")
def get_couple_profile(x_user_id: int = Header(..., alias="x-user-id")):
    get_couple_user(x_user_id)
    result = (
        supabase.table("couple_profiles")
        .select(PROFILE_FIELDS)
        .eq("user_id", x_user_id)
        .execute()
    )
    # אם עוד אין פרופיל, מחזירים null והלקוח יציג טופס ריק
    return {"profile": result.data[0] if result.data else None}


# --- נקודת קצה: יצירה או עדכון של פרופיל הזוג ---
@router.put("")
def save_couple_profile(
    data: CoupleProfileData,
    x_user_id: int = Header(..., alias="x-user-id"),
):
    user = get_couple_user(x_user_id)

    # 1. תאריך חתונה עתידי
    if data.wedding_date < date.today():
        raise HTTPException(status_code=400, detail="תאריך החתונה חייב להיות תאריך עתידי")

    # 2. אימייל בן/בת הזוג (אופציונלי)
    partner_email = (data.partner2_email or "").strip() or None
    if partner_email:
        if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", partner_email):
            raise HTTPException(status_code=400, detail="כתובת האימייל של בן/בת הזוג השני אינה תקינה")
        if partner_email.lower() == user["email"].lower():
            raise HTTPException(status_code=400, detail="לא ניתן להזין את כתובת האימייל שלך כבן/בת זוג שני")

    row = {
        "partner1_name": data.partner1_name.strip(),
        "partner2_name": data.partner2_name.strip(),
        "partner2_email": partner_email,
        "wedding_date": data.wedding_date.isoformat(),
        "sector": data.sector,
        "city": (data.city or "").strip() or None,
        "guest_count": data.guest_count,
        "updated_at": datetime.now(timezone.utc).isoformat(),
    }

    # 3. אם כבר יש פרופיל, מעדכנים אותו. אחרת, יוצרים חדש
    existing = supabase.table("couple_profiles").select("id").eq("user_id", x_user_id).execute()
    if existing.data:
        supabase.table("couple_profiles").update(row).eq("user_id", x_user_id).execute()
    else:
        supabase.table("couple_profiles").insert({**row, "user_id": x_user_id}).execute()

    return {"message": "פרופיל הזוג נשמר בהצלחה!"}
