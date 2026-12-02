import Link from "next/link";
import { redirect } from "next/navigation";
import { ClientCreateForm } from "@/features/clients/components/client-create-form";
import { ClientModuleShell } from "@/features/clients/components/client-module-shell";
import { getClientManagementContext } from "@/features/clients/lib/context";
import { requireClientModuleAccess } from "@/features/clients/lib/access";
import { getCurrentUser } from "@/lib/supabase/auth-user";

export default async function NewClientPage() {
  const { supabase, user } = await getCurrentUser();
  if (!user) redirect("/login");

  await requireClientModuleAccess(supabase, user);

  const context = await getClientManagementContext(supabase, user.id);
  if (!context.hasValidSubscription) {
    redirect("/dashboard/clients?subscription=required");
  }
  const { count: activeClients, error: clientsError } = await supabase
    .from("client")
    .select("id", { count: "exact", head: true })
    .eq("organization_id", context.organization.id)
    .eq("status", "active");
  if (clientsError) {
    throw new Error(`No se pudo revisar el límite de asesorados: ${clientsError.message}`);
  }
  const reachedLimit =
    context.maxClients !== null && (activeClients ?? 0) >= context.maxClients;

  return (
    <ClientModuleShell
      context={context}
      title="Nuevo asesorado"
      description="Registra sus datos personales. Su perfil de Nutria permanece sin vincular hasta que acepte una invitación."
    >
      <div className="mx-auto max-w-3xl rounded-3xl border border-black/5 bg-white p-5 shadow-sm sm:p-8">
        <div className="mb-7 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] opacity-50">Nuevo registro</p>
            <h2 className="mt-1 text-xl font-bold" style={{ color: context.theme.primary_color }}>
              Datos del asesorado
            </h2>
          </div>
          <Link href="/dashboard/clients" className="text-sm font-semibold underline underline-offset-4 opacity-65">
            Volver al listado
          </Link>
        </div>
        <ClientCreateForm
          primaryColor={context.theme.primary_color}
          defaultStatus={reachedLimit ? "inactive" : "active"}
          reachedLimit={reachedLimit}
        />
      </div>
    </ClientModuleShell>
  );
}
