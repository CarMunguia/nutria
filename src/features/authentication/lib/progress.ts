import "server-only";

import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

export type SignupStep = "profile" | "organization" | "settings" | "complete";

export type OrganizationRecord = {
  id: string;
  name: string;
  type: string;
  logo_url: string | null;
};

export type OrganizationSettingsRecord = {
  primary_color: string;
  secondary_color: string;
  accent_color: string;
  background_color: string;
  text_color: string;
  font_family: string;
  favicon_url: string | null;
  cover_url: string | null;
  language: string;
  timezone: string;
};

export type SignupProgress = {
  step: SignupStep;
  organization: OrganizationRecord | null;
  settings: OrganizationSettingsRecord | null;
};

export async function getSignupProgress(userId: string): Promise<SignupProgress> {
  const supabase = await createClient();
  const { data: profile, error: profileError } = await supabase
    .from("profile")
    .select("id")
    .eq("id", userId)
    .maybeSingle();

  if (profileError) throw new Error(`No se pudo revisar el perfil: ${profileError.message}`);
  if (!profile) return { step: "profile", organization: null, settings: null };

  const { data: member, error: memberError } = await supabase
    .from("organization_member")
    .select("organization_id")
    .eq("profile_id", userId)
    .eq("role", "owner")
    .eq("status", "active")
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  if (memberError) {
    throw new Error(`No se pudo revisar la organización: ${memberError.message}`);
  }
  if (!member) return { step: "organization", organization: null, settings: null };

  const { data: organization, error: organizationError } = await supabase
    .from("organization")
    .select("id,name,type,logo_url")
    .eq("id", member.organization_id)
    .maybeSingle();

  if (organizationError) {
    throw new Error(`No se pudo cargar la organización: ${organizationError.message}`);
  }
  if (!organization) {
    throw new Error("La organización vinculada al perfil ya no está disponible.");
  }

  const { data: settings, error: settingsError } = await supabase
    .from("organization_setting")
    .select(
      "primary_color,secondary_color,accent_color,background_color,text_color,font_family,favicon_url,cover_url,language,timezone"
    )
    .eq("organization_id", organization.id)
    .maybeSingle();

  if (settingsError) {
    throw new Error(`No se pudo revisar la configuración: ${settingsError.message}`);
  }

  const { data: subscription, error: subscriptionError } = await supabase
    .from("organization_subscription")
    .select("id")
    .eq("organization_id", organization.id)
    .in("status", ["trialing", "active", "past_due", "suspended"])
    .limit(1)
    .maybeSingle();

  if (subscriptionError) {
    throw new Error(`No se pudo revisar la suscripción: ${subscriptionError.message}`);
  }

  return {
    step: settings && subscription ? "complete" : "settings",
    organization: organization as OrganizationRecord,
    settings: (settings as OrganizationSettingsRecord | null) ?? null,
  };
}

export function onboardingHref(user: User): string {
  const metadata = user.user_metadata ?? {};
  const query = new URLSearchParams();
  if (typeof metadata.plan_slug === "string") query.set("plan", metadata.plan_slug);
  if (metadata.billing_interval === "yearly") query.set("interval", "yearly");
  const suffix = query.size ? `?${query.toString()}` : "";
  return `/onboarding${suffix}`;
}
