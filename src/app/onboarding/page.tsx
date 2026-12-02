import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AuthShell } from "@/features/authentication/components/auth-shell";
import {
  getSignupProgress,
} from "@/features/authentication/lib/progress";
import { OnboardingForm, OnboardingHeading } from "@/features/organizations/components/onboarding-form";
import { getCurrentUser } from "@/lib/supabase/auth-user";
import type { SubscriptionPlan } from "@/features/subscriptions/types";

type PageProps = {
  searchParams: Promise<{
    [key: string]: string | string[] | undefined;
  }>;
};

function firstValue(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default function OnboardingPage(props: PageProps) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F6F1E7]" />}>
      <OnboardingContent {...props} />
    </Suspense>
  );
}

async function OnboardingContent({ searchParams }: PageProps) {
  const query = await searchParams;
  const { supabase, user } = await getCurrentUser();
  if (!user) redirect("/login");

  const progress = await getSignupProgress(user.id);
  if (progress.step === "profile") redirect("/register?resume=profile");
  if (progress.step === "complete") redirect("/dashboard");

  const { data: planRows, error: plansError } = await supabase
    .from("subscription_plan")
    .select("id,slug,name,description,price_monthly,price_yearly,currency")
    .eq("is_active", true)
    .order("price_monthly", { ascending: true });

  const plans = (planRows ?? []) as SubscriptionPlan[];
  const metadata = user.user_metadata ?? {};
  const initialPlan =
    firstValue(query.plan) ??
    (typeof metadata.plan_slug === "string" ? metadata.plan_slug : "");
  const initialInterval =
    firstValue(query.interval) === "yearly" ||
    metadata.billing_interval === "yearly"
      ? "yearly"
      : "monthly";

  return (
    <AuthShell
      eyebrow="Tu espacio Nutria"
      title="Completa tu registro"
      description="Configura tu organización y deja lista la prueba antes de empezar a contar los 30 días."
    >
      <OnboardingHeading step={progress.step} />
      <OnboardingForm
        step={progress.step}
        organization={progress.organization}
        settings={progress.settings}
        plans={plans}
        plansError={plansError?.message ?? null}
        initialPlan={initialPlan}
        initialInterval={initialInterval}
      />
    </AuthShell>
  );
}
