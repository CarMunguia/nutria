import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ClientEditForm } from "@/features/clients/components/client-edit-form";
import { ClientModuleShell } from "@/features/clients/components/client-module-shell";
import { getClientManagementContext } from "@/features/clients/lib/context";
import { requireClientModuleAccess } from "@/features/clients/lib/access";
import type { ClientGender, ClientStatus } from "@/features/clients/types";
import { getCurrentUser } from "@/lib/supabase/auth-user";

export default async function EditClientPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { supabase, user } = await getCurrentUser();
  if (!user) redirect("/login");

  await requireClientModuleAccess(supabase, user);

  const context = await getClientManagementContext(supabase, user.id);
  const { data: client, error } = await supabase
    .from("client")
    .select("id,first_name,last_name,email,phone,date_of_birth,gender,status")
    .eq("id", id)
    .eq("organization_id", context.organization.id)
    .maybeSingle();

  if (error) throw new Error(`No se pudo cargar el asesorado: ${error.message}`);
  if (!client) notFound();

  return (
    <ClientModuleShell
      context={context}
      title="Editar asesorado"
      description={`Actualiza los datos personales de ${client.first_name} ${client.last_name}.`}
    >
      <section className="mx-auto max-w-3xl rounded-3xl border border-black/5 bg-white p-5 shadow-sm sm:p-8">
        <div className="mb-7 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-bold" style={{ color: context.theme.primary_color }}>
            Información personal
          </h2>
          <Link href={`/dashboard/clients/${client.id}`} className="text-sm font-semibold underline underline-offset-4 opacity-65">
            Cancelar edición
          </Link>
        </div>
        <ClientEditForm
          primaryColor={context.theme.primary_color}
          client={{
            ...client,
            gender: client.gender as ClientGender | null,
            status: client.status as ClientStatus,
          }}
        />
      </section>
    </ClientModuleShell>
  );
}
