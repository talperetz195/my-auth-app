import uuid
from datetime import datetime, timezone
from fastapi import APIRouter, File, Form, Header, HTTPException, UploadFile
from pydantic import BaseModel, Field
from db import supabase

router = APIRouter(prefix="/api/suppliers/me", tags=["supplier-profile"])

STORAGE_BUCKET = "supplier-gallery"
ALLOWED_IMAGE_TYPES = {"image/jpeg", "image/png", "image/webp"}
MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024  # 5MB


# --- מודלים לוולידציה (Pydantic) ---
class SupplierMeUpdate(BaseModel):
    description: str | None = Field(None, max_length=300)
    starting_price: float | None = Field(None, gt=0)


class PackageCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    description: str | None = Field(None, max_length=500)
    price: float = Field(gt=0)


class PackageUpdate(BaseModel):
    name: str | None = Field(None, min_length=1, max_length=120)
    description: str | None = Field(None, max_length=500)
    price: float | None = Field(None, gt=0)


# --- אימות ספק מאושר מחובר ---
def get_approved_supplier(x_user_id: int | None):
    if x_user_id is None:
        raise HTTPException(status_code=401, detail="חסר מזהה משתמש לאימות (x-user-id)")

    user_res = supabase.table("users").select("id, role").eq("id", x_user_id).execute()
    user = user_res.data[0] if user_res.data else None
    if user is None:
        raise HTTPException(status_code=401, detail="משתמש לא נמצא")

    if user.get("role") != "supplier":
        raise HTTPException(status_code=403, detail="גישה מותרת לספקים בלבד")

    sup_res = (
        supabase.table("suppliers")
        .select("id, user_id, business_name, status")
        .eq("user_id", x_user_id)
        .execute()
    )
    supplier = sup_res.data[0] if sup_res.data else None
    if supplier is None:
        raise HTTPException(status_code=403, detail="לא נמצא פרופיל ספק למשתמש זה")

    if supplier.get("status") != "approved":
        raise HTTPException(status_code=403, detail="רק ספק מאושר יכול לערוך את פרופיל העסק")

    return supplier


# --- 1. עדכון פרטי עסק (תיאור ומחיר התחלתי) ---
@router.patch("")
def update_my_supplier_profile(
    data: SupplierMeUpdate,
    x_user_id: int | None = Header(None, alias="x-user-id"),
):
    supplier = get_approved_supplier(x_user_id)

    update_fields = {"updated_at": datetime.now(timezone.utc).isoformat()}
    if data.description is not None:
        update_fields["description"] = data.description.strip() or None
    if data.starting_price is not None:
        update_fields["starting_price"] = data.starting_price

    if len(update_fields) == 1:
        raise HTTPException(status_code=400, detail="לא נשלחו שדות לעדכון")

    res = (
        supabase.table("suppliers")
        .update(update_fields)
        .eq("id", supplier["id"])
        .execute()
    )
    return {"message": "פרטי העסק עודכנו בהצלחה", "supplier": res.data[0] if res.data else None}


# --- 2. הוספת חבילה חדשה ---
@router.post("/packages")
def create_supplier_package(
    data: PackageCreate,
    x_user_id: int | None = Header(None, alias="x-user-id"),
):
    supplier = get_approved_supplier(x_user_id)

    clean_name = data.name.strip()
    if not clean_name:
        raise HTTPException(status_code=400, detail="נא להזין שם חבילה")

    row = {
        "supplier_id": supplier["id"],
        "name": clean_name,
        "description": (data.description or "").strip() or None,
        "price": data.price,
    }
    res = supabase.table("supplier_packages").insert(row).execute()
    return {"message": "החבילה נוספה בהצלחה", "package": res.data[0] if res.data else row}


# --- 3. עדכון חבילה קיימת ---
@router.patch("/packages/{package_id}")
def update_supplier_package(
    package_id: int,
    data: PackageUpdate,
    x_user_id: int | None = Header(None, alias="x-user-id"),
):
    supplier = get_approved_supplier(x_user_id)

    existing = (
        supabase.table("supplier_packages")
        .select("id, supplier_id")
        .eq("id", package_id)
        .execute()
    )
    pkg = existing.data[0] if existing.data else None
    if pkg is None:
        raise HTTPException(status_code=404, detail="החבילה לא נמצאה")
    if pkg["supplier_id"] != supplier["id"]:
        raise HTTPException(status_code=403, detail="אין הרשאה לערוך חבילה של ספק אחר")

    update_fields = {}
    if data.name is not None:
        clean_name = data.name.strip()
        if not clean_name:
            raise HTTPException(status_code=400, detail="שם החבילה אינו יכול להיות ריק")
        update_fields["name"] = clean_name
    if data.description is not None:
        update_fields["description"] = data.description.strip() or None
    if data.price is not None:
        update_fields["price"] = data.price

    if not update_fields:
        raise HTTPException(status_code=400, detail="לא נשלחו שדות לעדכון")

    res = (
        supabase.table("supplier_packages")
        .update(update_fields)
        .eq("id", package_id)
        .execute()
    )
    return {"message": "החבילה עודכנה בהצלחה", "package": res.data[0] if res.data else None}


# --- 4. מחיקת חבילה ---
@router.delete("/packages/{package_id}")
def delete_supplier_package(
    package_id: int,
    x_user_id: int | None = Header(None, alias="x-user-id"),
):
    supplier = get_approved_supplier(x_user_id)

    existing = (
        supabase.table("supplier_packages")
        .select("id, supplier_id")
        .eq("id", package_id)
        .execute()
    )
    pkg = existing.data[0] if existing.data else None
    if pkg is None:
        raise HTTPException(status_code=404, detail="החבילה לא נמצאה")
    if pkg["supplier_id"] != supplier["id"]:
        raise HTTPException(status_code=403, detail="אין הרשאה למחוק חבילה של ספק אחר")

    supabase.table("supplier_packages").delete().eq("id", package_id).execute()
    return {"message": "החבילה נמחקה בהצלחה"}


# --- 5. העלאת תמונה לגלריה (Supabase Storage + DB) ---
@router.post("/images")
async def upload_supplier_image(
    file: UploadFile = File(...),
    display_order: int = Form(0),
    x_user_id: int | None = Header(None, alias="x-user-id"),
):
    supplier = get_approved_supplier(x_user_id)

    if file.content_type not in ALLOWED_IMAGE_TYPES:
        raise HTTPException(
            status_code=400,
            detail="פורמט קובץ לא נתמך. יש להעלות תמונה מסוג JPEG, PNG או WEBP",
        )

    file_bytes = await file.read()
    if len(file_bytes) == 0:
        raise HTTPException(status_code=400, detail="הקובץ שהועלה ריק")
    if len(file_bytes) > MAX_IMAGE_SIZE_BYTES:
        raise HTTPException(status_code=400, detail="גודל התמונה חורג מהמותר (מקסימום 5MB)")

    ext_map = {"image/jpeg": "jpg", "image/png": "png", "image/webp": "webp"}
    ext = ext_map[file.content_type]
    storage_path = f"{supplier['id']}/{uuid.uuid4().hex}.{ext}"

    try:
        supabase.storage.from_(STORAGE_BUCKET).upload(
            path=storage_path,
            file=file_bytes,
            file_options={"content-type": file.content_type},
        )
        public_url = supabase.storage.from_(STORAGE_BUCKET).get_public_url(storage_path)
    except Exception as e:
        print("שגיאה בהעלאה ל-Supabase Storage:", e)
        raise HTTPException(status_code=500, detail="העלאת התמונה לאחסון נכשלה")

    row = {
        "supplier_id": supplier["id"],
        "image_url": public_url,
        "storage_path": storage_path,
        "display_order": display_order,
    }
    res = supabase.table("supplier_images").insert(row).execute()
    return {"message": "התמונה הועלתה בהצלחה", "image": res.data[0] if res.data else row}


# --- 6. מחיקת תמונה מהגלריה ---
@router.delete("/images/{image_id}")
def delete_supplier_image(
    image_id: int,
    x_user_id: int | None = Header(None, alias="x-user-id"),
):
    supplier = get_approved_supplier(x_user_id)

    existing = (
        supabase.table("supplier_images")
        .select("id, supplier_id, storage_path")
        .eq("id", image_id)
        .execute()
    )
    img = existing.data[0] if existing.data else None
    if img is None:
        raise HTTPException(status_code=404, detail="התמונה לא נמצאה")
    if img["supplier_id"] != supplier["id"]:
        raise HTTPException(status_code=403, detail="אין הרשאה למחוק תמונה של ספק אחר")

    if img.get("storage_path"):
        try:
            supabase.storage.from_(STORAGE_BUCKET).remove([img["storage_path"]])
        except Exception as e:
            print("אזהרה במחיקת קובץ מה-Storage:", e)

    supabase.table("supplier_images").delete().eq("id", image_id).execute()
    return {"message": "התמונה נמחקה בהצלחה"}