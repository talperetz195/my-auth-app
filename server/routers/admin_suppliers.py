from typing import Any, Literal
from fastapi import APIRouter, Depends, Header, HTTPException
from pydantic import BaseModel


router = APIRouter(prefix="/api/admin/suppliers", tags=["admin-suppliers"])


class SupplierDecisionRequest(BaseModel):
    decision: Literal["approved", "rejected"]
    rejection_reason: str | None = None


def get_supabase_client() -> Any:
    """Placeholder dependency; wire the project's client in main.py later."""
    raise HTTPException(status_code=500, detail="Supabase client is not wired yet")


def verify_admin(
    x_user_id: int = Header(..., alias="x-user-id"),
    supabase: Any = Depends(get_supabase_client),
) -> int:
    result = (
        supabase.table("users")
        .select("id, role")
        .eq("id", x_user_id)
        .execute()
    )
    user = result.data[0] if result.data else None
    if user is None or user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="אין הרשאת מנהל לביצוע פעולה זו")
    return x_user_id


@router.get("/pending")
def get_pending_suppliers(
    _admin_id: int = Depends(verify_admin),
    supabase: Any = Depends(get_supabase_client),
) -> dict[str, Any]:
    result = supabase.table("suppliers").select("*").eq("status", "pending").execute()
    return {"suppliers": result.data or []}


@router.patch("/{supplier_id}/decision")
def decide_supplier(
    supplier_id: int,
    payload: SupplierDecisionRequest,
    _admin_id: int = Depends(verify_admin),
    supabase: Any = Depends(get_supabase_client),
) -> dict[str, int | str | bool]:
    result = (
        supabase.table("suppliers")
        .select("id, user_id")
        .eq("id", supplier_id)
        .execute()
    )
    supplier = result.data[0] if result.data else None
    if supplier is None:
        raise HTTPException(status_code=404, detail="הספק לא נמצא")

    update_data: dict[str, Any] = {"status": payload.decision}
    if payload.decision == "rejected":
        cleaned_reason = (payload.rejection_reason or "").strip()
        update_data["rejection_reason"] = cleaned_reason or None
    else:
        update_data["rejection_reason"] = None

    (
        supabase.table("suppliers")
        .update(update_data)
        .eq("id", supplier_id)
        .execute()
    )

    user_role_updated = False
    if payload.decision == "approved" and supplier.get("user_id") is not None:
        (
            supabase.table("users")
            .update({"role": "supplier"})
            .eq("id", supplier["user_id"])
            .execute()
        )
        user_role_updated = True

    return {
        "supplier_id": supplier_id,
        "status": payload.decision,
        "user_role_updated": user_role_updated,
    }
    

# --- נתוני מסך הבית של המנהל (364.2) ---
@router.get("/overview")
def get_admin_overview(
    _admin_id: int = Depends(verify_admin),
    supabase: Any = Depends(get_supabase_client),
) -> dict[str, Any]:
    # 1. ספקים ממתינים ומאושרים
    pending = supabase.table("suppliers").select("*").eq("status", "pending").execute().data or []
    approved = supabase.table("suppliers").select("*").eq("status", "approved").execute().data or []

    # 2. ספירת זוגות: שני בני זוג שמחוברים לאותו פרופיל נספרים כזוג אחד
    couple_users = supabase.table("users").select("id").eq("role", "couple").execute().data or []
    profiles = supabase.table("couple_profiles").select("partner2_user_id").execute().data or []
    linked_partner_ids = {p["partner2_user_id"] for p in profiles}
    couples_count = sum(1 for user in couple_users if user["id"] not in linked_partner_ids)

    return {"pending": pending, "approved": approved, "couples_count": couples_count}