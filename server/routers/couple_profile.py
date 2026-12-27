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
PROFILE_FIELDS = (
    "id, partner1_name, partner2_name, partner2_email, partner2_user_id, "
    "wedding_date, sector, city, guest_count"
)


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


def find_couple_profile(user_id: int, email: str, columns: str = "*"):
    # 1. בעל הפרופיל הראשי
    by_owner = (
        supabase.table("couple_profiles")
        .select(columns)
        .eq("user_id", user_id)
        .execute()
    )
    if by_owner.data:
        return by_owner.data[0]

    # 2. בן/בת זוג שכבר קושר לפי user_id
    by_partner_id = (
        supabase.table("couple_profiles")
        .select(columns)
        .eq("partner2_user_id", user_id)
        .execute()
    )
    if by_partner_id.data:
        return by_partner_id.data[0]

    # 3. בן/בת זוג לפי מייל (למקרה שעדיין לא מולא partner2_user_id)
    normalized_email = (email or "").strip().lower()
    if not normalized_email:
        return None

    by_partner_email = (
        supabase.table("couple_profiles")
        .select(columns)
        .eq("partner2_email", normalized_email)
        .execute()
    )
    return by_partner_email.data[0] if by_partner_email.data else None


def resolve_partner2_user_id(partner_email: str | None) -> int | None:
    if not partner_email:
        return None
    normalized_email = partner_email.strip().lower()
    res = (
        supabase.table("users")
        .select("id, email")
        .ilike("email", normalized_email)
        .execute()
    )
    for row in res.data or []:
        if (row.get("email") or "").strip().lower() == normalized_email:
            return row["id"]
    return None


# --- נקודת קצה: שליפת פרופיל הזוג ---
@router.get("")
def get_couple_profile(x_user_id: int = Header(..., alias="x-user-id")):
    user = get_couple_user(x_user_id)
    profile = find_couple_profile(x_user_id, user["email"], PROFILE_FIELDS)

    # שיוך אוטומטי של בן/בת הזוג לפי האימייל, אם עדיין לא נשמר קישור למשתמש
    if profile and profile.get("partner2_user_id") is None:
        partner_email = (profile.get("partner2_email") or "").strip().lower()
        if partner_email and partner_email == (user["email"] or "").strip().lower():
            supabase.table("couple_profiles").update(
                {"partner2_user_id": user["id"]}
            ).eq("id", profile["id"]).execute()
            profile["partner2_user_id"] = user["id"]

    # אם עוד אין פרופיל, מחזירים null והלקוח יציג טופס ריק
    return {"profile": profile}


# --- נקודת קצה: יצירה או עדכון של פרופיל הזוג ---
@router.put("")
def save_couple_profile(
    data: CoupleProfileData,
    x_user_id: int = Header(..., alias="x-user-id"),
):
    user = get_couple_user(x_user_id)

    # 1. תאריך החתונה חייב להיות בעתיד
    if data.wedding_date < date.today():
        raise HTTPException(status_code=400, detail="תאריך החתונה חייב להיות תאריך עתידי")

    # מאתרים את הפרופיל לפני בדיקת האימייל כדי שבן/בת הזוג לא ידרסו את פרטי הקישור
    existing = find_couple_profile(x_user_id, user["email"], "id, user_id, partner2_user_id")
    is_owner = existing is None or existing["user_id"] == x_user_id

    partner_email = None
    partner2_user_id = None
    if is_owner:
        # 2. אימייל בן/בת הזוג (אופציונלי)
        partner_email = (data.partner2_email or "").strip().lower() or None
        if partner_email:
            if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", partner_email):
                raise HTTPException(status_code=400, detail="כתובת האימייל של בן/בת הזוג השני אינה תקינה")
            if partner_email == user["email"].strip().lower():
                raise HTTPException(status_code=400, detail="לא ניתן להזין את כתובת האימייל שלך כבן/בת זוג שני")

        partner2_user_id = resolve_partner2_user_id(partner_email)
        if partner2_user_id is not None:
            linked_profiles = (
                supabase.table("couple_profiles")
                .select("id")
                .eq("partner2_user_id", partner2_user_id)
                .execute()
            )
            current_profile_id = existing["id"] if existing else None
            if any(profile["id"] != current_profile_id for profile in linked_profiles.data or []):
                raise HTTPException(status_code=400, detail="בן/בת הזוג כבר משויכים לפרופיל אחר")

    row = {
        "partner1_name": data.partner1_name.strip(),
        "partner2_name": data.partner2_name.strip(),
        "wedding_date": data.wedding_date.isoformat(),
        "sector": data.sector,
        "city": (data.city or "").strip() or None,
        "guest_count": data.guest_count,
        "updated_at": datetime.now(timezone.utc).isoformat(),
    }
    if is_owner:
        row["partner2_email"] = partner_email
        row["partner2_user_id"] = partner2_user_id

    # 3. אם כבר יש פרופיל, מעדכנים אותו. אחרת, יוצרים חדש
    if existing:
        supabase.table("couple_profiles").update(row).eq("id", existing["id"]).execute()
    else:
        supabase.table("couple_profiles").insert({**row, "user_id": x_user_id}).execute()

    return {"message": "פרופיל הזוג נשמר בהצלחה!"}
