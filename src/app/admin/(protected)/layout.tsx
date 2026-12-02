import { requirePlatformAdmin } from "@/features/admin/lib/authorization";
import { AdminShell } from "@/features/admin/components/admin-shell";

export const instant = false;

export default async function ProtectedAdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { supabase, user } = await requirePlatformAdmin();
  const { data: profile } = await supabase
    .from("profile")
    .select("first_name,last_name,avatar_url")
    .eq("id", user.id)
    .maybeSingle();

  const userName =
    [profile?.first_name, profile?.last_name].filter(Boolean).join(" ").trim() ||
    user.email ||
    "Super Admin";

  return (
    <AdminShell
      userName={userName}
      email={user.email ?? ""}
      avatarUrl={profile?.avatar_url ?? null}
    >
      {children}
    </AdminShell>
  );
}
