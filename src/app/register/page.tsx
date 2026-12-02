import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AuthShell } from "@/features/authentication/components/auth-shell";
import { RegisterForm } from "@/features/authentication/components/register-form";
import { getSignupProgress, onboardingHref } from "@/features/authentication/lib/progress";
import { getCurrentUser } from "@/lib/supabase/auth-user";

type PageProps = {
  searchParams: Promise<{
    [key: string]: string | string[] | undefined;
  }>;
};

function firstValue(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default function RegisterPage(props: PageProps) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F6F1E7]" />}>
      <RegisterContent {...props} />
    </Suspense>
  );
}

async function RegisterContent({ searchParams }: PageProps) {
  const query = await searchParams;
  const { user } = await getCurrentUser();

  if (user) {
    const progress = await getSignupProgress(user.id);
    if (progress.step !== "profile") redirect(onboardingHref(user));
  }

  const initialPlan =
    firstValue(query.plan) ??
    (typeof user?.user_metadata?.plan_slug === "string"
      ? user.user_metadata.plan_slug
      : "");
  const initialInterval =
    firstValue(query.interval) === "yearly" ||
    user?.user_metadata?.billing_interval === "yearly"
      ? "yearly"
      : "monthly";

  return (
    <AuthShell
      eyebrow={user ? "Registro pendiente" : "Comienza tu prueba gratis"}
      title={
        user && firstValue(query.confirmed) === "1"
          ? "¡Correo confirmado!"
          : user
            ? "Completa tu perfil"
            : "Crea tu cuenta"
      }
      description={
        user
          ? firstValue(query.confirmed) === "1"
            ? "Tu cuenta está verificada. Completa los datos de tu perfil y continuaremos desde donde lo dejaste."
            : "Ya tienes una cuenta. Completa los datos de tu perfil y continuaremos desde donde lo dejaste."
          : "Primero registramos tu perfil. Después podrás crear tu organización y configurar tu espacio."
      }
    >
      <RegisterForm
        resume={Boolean(user)}
        confirmed={firstValue(query.confirmed) === "1"}
        initialMetadata={user?.user_metadata ?? {}}
        initialPlan={initialPlan}
        initialInterval={initialInterval}
      />
    </AuthShell>
  );
}
