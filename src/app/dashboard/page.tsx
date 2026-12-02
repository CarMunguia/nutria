import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Button } from "@/components/ui/button";
import { getSignupProgress, onboardingHref } from "@/features/authentication/lib/progress";
import { getCurrentUser } from "@/lib/supabase/auth-user";
import { createClient } from "@/lib/supabase/server";

export default function DashboardPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F6F1E7]" />}>
      <DashboardContent />
    </Suspense>
  );
}

async function DashboardContent() {
  const { supabase, user } = await getCurrentUser();
  if (!user) redirect("/login");

  const progress = await getSignupProgress(user.id);
  if (progress.step === "profile") redirect("/register?resume=profile");
  if (progress.step !== "complete") {
    if (progress.step === "organization") {
      const { data: activeMembership, error: membershipError } = await supabase
        .from("organization_member")
        .select("role")
        .eq("profile_id", user.id)
        .eq("status", "active")
        .order("created_at", { ascending: true })
        .limit(1)
        .maybeSingle();

      if (membershipError) {
        throw new Error(`No se pudo verificar la membresía: ${membershipError.message}`);
      }
      if (activeMembership?.role === "professional") redirect("/dashboard/clients");
      if (activeMembership?.role === "admin" || activeMembership?.role === "assistant") {
        redirect("/dashboard/team");
      }
    }
    redirect(onboardingHref(user));
  }

  const { data: profile, error: profileError } = await supabase
    .from("profile")
    .select("first_name")
    .eq("id", user.id)
    .maybeSingle();
  if (profileError) throw new Error(`No se pudo cargar el perfil: ${profileError.message}`);

  async function signOut() {
    "use server";
    const client = await createClient();
    const { error: signOutError } = await client.auth.signOut();
    if (signOutError) throw new Error(`No se pudo cerrar sesión: ${signOutError.message}`);
    redirect("/login");
  }

  return (
    <main className="min-h-screen bg-[#F6F1E7] px-5 py-8 text-[#1F2A24] sm:px-8">
      <header className="mx-auto flex max-w-5xl items-center justify-between">
        <Link href="/" className="text-xl font-bold text-[#1E4D3B]">nutria</Link>
        <form action={signOut}>
          <Button variant="secondary" className="px-4 py-2 text-sm font-semibold">
            Cerrar sesión
          </Button>
        </form>
      </header>
      <section className="mx-auto mt-20 max-w-5xl rounded-[2rem] bg-white p-8 shadow-lg shadow-[#1E4D3B]/5 sm:p-12">
        <p className="text-sm font-bold uppercase tracking-[0.18em] text-[#9A6A47]">
          Tu espacio de trabajo
        </p>
        <h1 className="mt-3 text-4xl font-bold tracking-tight text-[#1E4D3B] sm:text-5xl">
          Bienvenido{profile?.first_name ? `, ${profile.first_name}` : ""}
        </h1>
        <p className="mt-4 text-lg text-[#1F2A24]/65">
          {progress.organization?.name}
        </p>
        <Link
          href="/dashboard/clients"
          className="mt-8 inline-flex rounded-full bg-[#1E4D3B] px-6 py-3.5 font-bold text-white transition hover:bg-[#163c2e]"
        >
          Administrar asesorados
        </Link>
        <Link
          href="/dashboard/team"
          className="ml-3 mt-8 inline-flex rounded-full border border-[#1E4D3B]/20 px-6 py-3.5 font-bold text-[#1E4D3B] transition hover:bg-[#1E4D3B]/5"
        >
          Ver profesionales
        </Link>
      </section>
    </main>
  );
}
