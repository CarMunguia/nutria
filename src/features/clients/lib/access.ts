import "server-only";

import { redirect } from "next/navigation";
import { getSignupProgress, onboardingHref } from "@/features/authentication/lib/progress";
import type { createClient } from "@/lib/supabase/server";
import type { User } from "@supabase/supabase-js";

type SupabaseClient = Awaited<ReturnType<typeof createClient>>;

export async function requireClientModuleAccess(
  supabase: SupabaseClient,
  user: User
): Promise<void> {
  const progress = await getSignupProgress(user.id);
  if (progress.step === "profile") redirect("/register?resume=profile");
  if (progress.step === "complete") return;

  if (progress.step === "organization") {
    const { data: membership, error } = await supabase
      .from("organization_member")
      .select("organization_id")
      .eq("profile_id", user.id)
      .eq("role", "professional")
      .eq("status", "active")
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle();

    if (error) {
      throw new Error(`No se pudo verificar la membresía profesional: ${error.message}`);
    }
    if (membership) return;
  }

  redirect(onboardingHref(user));
}
