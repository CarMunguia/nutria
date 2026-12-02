import Image from "next/image";
import { redirect } from "next/navigation";
import { AdminLoginForm } from "@/features/admin/components/admin-login-form";
import { getCurrentUser } from "@/lib/supabase/auth-user";

export const instant = false;

export default async function AdminLoginPage() {
  const { supabase, user } = await getCurrentUser();
  if (user) {
    const { data: isAdmin } = await supabase.rpc("is_platform_admin");
    if (isAdmin) redirect("/admin/dashboard");
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F6F1E7] px-4 py-10">
      <section className="w-full max-w-md rounded-[2rem] border border-[#1E4D3B]/10 bg-white p-7 shadow-xl shadow-[#1E4D3B]/5 sm:p-10">
        <div className="flex items-center gap-3">
          <Image src="/images/logo.svg" alt="Nutria" width={145} height={124} className="h-12 w-auto" />
          <span className="rounded-full border border-[#1E4D3B]/10 px-3 py-1 text-xs font-bold text-[#9A6A47]">
            ADMIN
          </span>
        </div>
        <p className="mt-8 text-xs font-bold uppercase tracking-[0.18em] text-[#9A6A47]">
          Acceso exclusivo
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#1E4D3B]">
          Centro de Administración
        </h1>
        <p className="mt-3 text-sm leading-6 text-[#1F2A24]/65">
          Inicia sesión con una cuenta autorizada como Super Administrador.
        </p>
        <div className="mt-8">
          <AdminLoginForm />
        </div>
      </section>
    </main>
  );
}
