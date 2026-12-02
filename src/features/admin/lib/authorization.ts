import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/supabase/auth-user";

export async function requirePlatformAdmin() {
  const { supabase, user } = await getCurrentUser();
  if (!user) redirect("/admin/login");

  const { data: isAdmin, error } = await supabase.rpc("is_platform_admin");
  if (error) throw new Error(`No se pudo verificar el acceso administrativo: ${error.message}`);
  if (!isAdmin) {
    await supabase.auth.signOut();
    redirect("/admin/login?error=unauthorized");
  }

  return { supabase, user };
}
