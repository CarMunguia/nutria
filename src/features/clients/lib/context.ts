import "server-only";

import type { createClient } from "@/lib/supabase/server";
import type { ClientTheme } from "@/features/clients/types";

type SupabaseClient = Awaited<ReturnType<typeof createClient>>;

export type ClientManagementContext = {
  organization: {
    id: string;
    name: string;
    logo_url: string | null;
  };
  theme: ClientTheme;
  maxClients: number | null;
  hasValidSubscription: boolean;
};

const defaultTheme: ClientTheme = {
  primary_color: "#1E4D3B",
  accent_color: "#9A6A47",
  background_color: "#F6F1E7",
  text_color: "#1F2A24",
  font_family: "Geist",
};

export async function getClientManagementContext(
  supabase: SupabaseClient,
  userId: string
): Promise<ClientManagementContext> {
  const membershipQuery = supabase
    .from("organization_member")
    .select("organization_id")
    .eq("profile_id", userId)
    .eq("status", "active")
    .order("created_at", { ascending: true })
    .limit(1);

  const ownerResult = await membershipQuery.eq("role", "owner").maybeSingle();
  if (ownerResult.error) {
    throw new Error(`No se pudo verificar la membresía: ${ownerResult.error.message}`);
  }
  const membershipResult = ownerResult.data
    ? ownerResult
    : await supabase
        .from("organization_member")
        .select("organization_id")
        .eq("profile_id", userId)
        .eq("status", "active")
        .eq("role", "professional")
        .order("created_at", { ascending: true })
        .limit(1)
        .maybeSingle();
  const membership = membershipResult.data;

  if (membershipResult.error) {
    throw new Error(`No se pudo verificar la membresía: ${membershipResult.error.message}`);
  }
  if (!membership) {
    throw new Error("Tu cuenta no tiene una membresía activa con permiso para administrar asesorados.");
  }

  const [
    { data: organization, error: organizationError },
    { data: settings, error: settingsError },
    { data: limits, error: limitsError },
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
    supabase.rpc("get_client_registration_limits", {
      p_organization_id: membership.organization_id,
    }),
  ]);

  if (organizationError) {
    throw new Error(`No se pudo cargar la organización: ${organizationError.message}`);
  }
  if (!organization) throw new Error("La organización activa ya no está disponible.");
  if (settingsError) {
    throw new Error(`No se pudo cargar la identidad visual: ${settingsError.message}`);
  }
  if (limitsError) throw new Error(`No se pudo revisar la suscripción: ${limitsError.message}`);

  const theme = settings
    ? {
        primary_color: settings.primary_color,
        accent_color: settings.accent_color,
        background_color: settings.background_color,
        text_color: settings.text_color,
        font_family: settings.font_family,
      }
    : defaultTheme;

  const registrationLimits = limits?.[0];

  return {
    organization,
    theme,
    maxClients: registrationLimits?.max_clients ?? null,
    hasValidSubscription: registrationLimits?.subscription_is_valid === true,
  };
}
