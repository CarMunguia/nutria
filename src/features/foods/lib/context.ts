import "server-only";
import type { createClient } from "@/lib/supabase/server";

type SupabaseClient = Awaited<ReturnType<typeof createClient>>;

export async function getOrganizationFoodContext(supabase: SupabaseClient, userId: string) {
  const activeMembershipQuery = supabase
    .from("organization_member")
    .select("organization_id,role")
    .eq("profile_id", userId)
    .eq("status", "active")
    .order("created_at", { ascending: true });
  const ownerResult = await activeMembershipQuery.eq("role", "owner").limit(1).maybeSingle();
  if (ownerResult.error) throw new Error(`No se pudo verificar la membresía: ${ownerResult.error.message}`);
  const adminResult = ownerResult.data
    ? ownerResult
    : await supabase
        .from("organization_member")
        .select("organization_id,role")
        .eq("profile_id", userId)
        .eq("status", "active")
        .eq("role", "admin")
        .order("created_at", { ascending: true })
        .limit(1)
        .maybeSingle();
  if (adminResult.error) throw new Error(`No se pudo verificar la membresía: ${adminResult.error.message}`);
  let membership = adminResult.data;
  if (!membership) {
    const memberResult = await supabase
      .from("organization_member")
      .select("organization_id,role")
      .eq("profile_id", userId)
      .eq("status", "active")
      .in("role", ["professional", "assistant"])
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle();
    if (memberResult.error) throw new Error(`No se pudo verificar la membresía: ${memberResult.error.message}`);
    membership = memberResult.data;
  }
  if (!membership) throw new Error("Tu cuenta no tiene una membresía activa en una organización.");

  const { data: organization, error: organizationError } = await supabase
    .from("organization")
    .select("id,name,logo_url")
    .eq("id", membership.organization_id)
    .maybeSingle();
  if (organizationError) throw new Error(`No se pudo cargar la organización: ${organizationError.message}`);
  if (!organization) throw new Error("La organización activa ya no está disponible.");

  const { data: settings } = await supabase
    .from("organization_setting")
    .select("primary_color,accent_color,background_color,text_color,font_family")
    .eq("organization_id", organization.id)
    .maybeSingle();

  const { data: canManage, error: permissionError } = await supabase.rpc("can_manage_org_catalog", {
    p_organization_id: organization.id,
  });
  if (permissionError) throw new Error(`No se pudo verificar el permiso del catálogo: ${permissionError.message}`);

  return {
    organization,
    role: membership.role,
    canManage: canManage === true,
    theme: settings ?? {
      primary_color: "#1E4D3B",
      accent_color: "#9A6A47",
      background_color: "#F6F1E7",
      text_color: "#1F2A24",
      font_family: "Geist",
    },
  };
}
