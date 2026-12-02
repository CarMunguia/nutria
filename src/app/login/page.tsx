import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AuthShell } from "@/features/authentication/components/auth-shell";
import { LoginForm } from "@/features/authentication/components/login-form";
import { onboardingHref } from "@/features/authentication/lib/progress";
import { getCurrentUser } from "@/lib/supabase/auth-user";

type PageProps = {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};

export default function LoginPage(props: PageProps) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F6F1E7]" />}>
      <LoginContent {...props} />
    </Suspense>
  );
}

async function LoginContent({ searchParams }: PageProps) {
  const query = await searchParams;
  const confirmationValue = query.confirmation;
  const confirmation = Array.isArray(confirmationValue)
    ? confirmationValue[0]
    : confirmationValue;
  const { user } = await getCurrentUser();
  if (user) redirect(onboardingHref(user));

  return (
    <AuthShell
      eyebrow="Qué gusto verte"
      title="Inicia sesión"
      description="Si tu registro quedó pendiente, te enviaremos al paso exacto que falta."
    >
      <LoginForm
        confirmationRequired={confirmation === "required"}
        confirmationFailed={confirmation === "failed"}
      />
    </AuthShell>
  );
}
