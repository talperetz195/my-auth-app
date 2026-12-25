import { Router } from "express";

const router = Router();

let supabaseClient = null;

export function setSupabaseClient(client) {
  supabaseClient = client;
}

function getSupabaseClient() {
  if (!supabaseClient) {
    const err = new Error("Supabase client is not wired yet");
    err.status = 500;
    throw err;
  }
  return supabaseClient;
}

async function verifyAdmin(req, res, next) {
  try {
    const rawUserId = req.header("x-user-id");
    const userId = Number(rawUserId);
    if (!rawUserId || Number.isNaN(userId)) {
      return res.status(403).json({ detail: "אין הרשאת מנהל לביצוע פעולה זו" });
    }

    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from("users")
      .select("id, role")
      .eq("id", userId)
      .maybeSingle();

    if (error || !data || data.role !== "admin") {
      return res.status(403).json({ detail: "אין הרשאת מנהל לביצוע פעולה זו" });
    }

    req.adminId = userId;
    return next();
  } catch (err) {
    return res.status(err.status || 500).json({ detail: err.message });
  }
}

router.get("/pending", verifyAdmin, async (req, res) => {
  try {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from("suppliers")
      .select("*")
      .eq("status", "pending");

    if (error) {
      return res.status(500).json({ detail: error.message });
    }
    return res.json({ suppliers: data || [] });
  } catch (err) {
    return res.status(err.status || 500).json({ detail: err.message });
  }
});

router.patch("/:supplierId/decision", verifyAdmin, async (req, res) => {
  try {
    const supplierId = Number(req.params.supplierId);
    const { decision } = req.body || {};

    if (!["approved", "rejected"].includes(decision)) {
      return res.status(400).json({ detail: "decision must be approved or rejected" });
    }

    const supabase = getSupabaseClient();
    const { data: supplier, error: fetchError } = await supabase
      .from("suppliers")
      .select("id, user_id, status")
      .eq("id", supplierId)
      .maybeSingle();

    if (fetchError) {
      return res.status(500).json({ detail: fetchError.message });
    }
    if (!supplier) {
      return res.status(404).json({ detail: "הספק לא נמצא" });
    }

    const { error: updateError } = await supabase
      .from("suppliers")
      .update({ status: decision })
      .eq("id", supplierId);

    if (updateError) {
      return res.status(500).json({ detail: updateError.message });
    }

    let userRoleUpdated = false;
    if (decision === "approved" && supplier.user_id != null) {
      const { error: roleError } = await supabase
        .from("users")
        .update({ role: "supplier" })
        .eq("id", supplier.user_id);

      if (roleError) {
        return res.status(500).json({ detail: roleError.message });
      }
      userRoleUpdated = true;
    }

    return res.json({
      supplier_id: supplierId,
      status: decision,
      user_role_updated: userRoleUpdated,
    });
  } catch (err) {
    return res.status(err.status || 500).json({ detail: err.message });
  }
});

export default router;