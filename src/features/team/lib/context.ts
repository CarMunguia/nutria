import "server-only";

import type { createClient } from "@/lib/supabase/server";
import type { OrganizationTeamContext, OrganizationRole } from "@/features/team/types";

type SupabaseClient = Awaited<ReturnType<typeof createClient>>;

const defaultTheme = {
  primary_color: "#1E4D3B",
  accent_color: "#9A6A47",
  background_color: "#F6F1E7",
  text_color: "#1F2A24",
  font_family: "Geist",
};

export async function getOrganizationTeamContext(
  supabase: SupabaseClient,
  userId: string
): Promise<OrganizationTeamContext> {
  const { data: membership, error: membershipError } = await supabase
    .from("organization_member")
    .select("id,organization_id,role")
    .eq("profile_id", userId)
    .eq("status", "active")
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  if (membershipError) {
    throw new Error(`No se pudo verificar la membresía: ${membershipError.message}`);
  }
  if (!membership) throw new Error("No tienes una membresía activa en una organización.");

  const [
    { data: organization, error: organizationError },
    { data: settings, error: settingsError },
  ] = await Promise.all([
    supabase
      .from("organization")
      .select("id,name,logo_url")
      .eq("id", membership.organization_id)
      .maybeSingle(),
    supabase
      .from("organization_setting")
      .select("primary_color,accent_color,background_color,text_color,font_family")
      .eq("organization_id", membership.organization_id)
      .maybeSingle(),
  ]);

  if (organizationError) {
    throw new Error(`No se pudo cargar la organización: ${organizationError.message}`);
  }
  if (!organization) throw new Error("La organización activa ya no está disponible.");
  if (settingsError) {
    throw new Error(`No se pudo cargar la identidad visual: ${settingsError.message}`);
  }

  return {
    organization,
    theme: settings ?? defaultTheme,
    currentMemberId: membership.id,
    currentRole: membership.role as OrganizationRole,
  };
}
