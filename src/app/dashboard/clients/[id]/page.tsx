import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ClientModuleShell } from "@/features/clients/components/client-module-shell";
import { ClientStatusControl } from "@/features/clients/components/client-status-control";
import { getClientManagementContext } from "@/features/clients/lib/context";
import { requireClientModuleAccess } from "@/features/clients/lib/access";
import type { ClientGender, ClientStatus } from "@/features/clients/types";
import { getCurrentUser } from "@/lib/supabase/auth-user";

function calculateAge(dateOfBirth: string | null): number | null {
  if (!dateOfBirth) return null;
  const birth = new Date(`${dateOfBirth}T12:00:00`);
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  if (
    today.getMonth() < birth.getMonth() ||
    (today.getMonth() === birth.getMonth() && today.getDate() < birth.getDate())
  ) {
    age -= 1;
  }
  return age >= 0 ? age : null;
}

function genderLabel(gender: ClientGender | null): string {
  if (gender === "female") return "Mujer";
  if (gender === "male") return "Hombre";
  if (gender === "other") return "Otro";
  if (gender === "prefer_not_to_say") return "Prefiere no decirlo";
  return "Sin especificar";
}

function statusLabel(status: ClientStatus): string {
  if (status === "active") return "Activo";
  if (status === "inactive") return "Inactivo";
  return "Archivado";
}

export default async function ClientDetailsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const { supabase, user } = await getCurrentUser();
  if (!user) redirect("/login");

  await requireClientModuleAccess(supabase, user);

  const context = await getClientManagementContext(supabase, user.id);
  const { data: client, error } = await supabase
    .from("client")
    .select("id,first_name,last_name,email,phone,avatar_url,date_of_birth,gender,status,created_at")
    .eq("id", id)
    .eq("organization_id", context.organization.id)
    .maybeSingle();

  if (error) throw new Error(`No se pudo cargar el asesorado: ${error.message}`);
  if (!client) notFound();

  const age = calculateAge(client.date_of_birth);
  return (
    <ClientModuleShell
      context={context}
      title={`${client.first_name} ${client.last_name}`}
      description="Consulta sus datos personales y administra su estado. Las demás secciones del expediente se habilitarán por etapas."
    >
      {query.updated === "1" && (
        <p role="status" className="mb-5 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-900">
          Los datos del asesorado se actualizaron.
        </p>
      )}
      {query.status === "updated" && (
        <p role="status" className="mb-5 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-900">
          El estado del asesorado se actualizó.
        </p>
      )}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(18rem,0.8fr)]">
        <section className="rounded-3xl border border-black/5 bg-white p-6 shadow-sm sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-5">
            <div className="flex items-center gap-4">
              {client.avatar_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={client.avatar_url} alt="" className="h-20 w-20 rounded-2xl object-cover" />
              ) : (
                <span
                  aria-hidden="true"
                  className="flex h-20 w-20 items-center justify-center rounded-2xl text-2xl font-bold text-white"
                  style={{ backgroundColor: context.theme.primary_color }}
                >
                  {`${client.first_name[0] ?? ""}${client.last_name[0] ?? ""}`.toLocaleUpperCase("es-MX")}
                </span>
              )}
              <div>
                <span
                  className={`inline-flex rounded-full px-3 py-1 text-xs font-bold ${
                    client.status === "active"
                      ? "bg-emerald-50 text-emerald-800"
                      : client.status === "inactive"
                        ? "bg-amber-50 text-amber-800"
                        : "bg-stone-100 text-stone-600"
                  }`}
                >
                  {statusLabel(client.status as ClientStatus)}
                </span>
                <h2 className="mt-2 text-xl font-bold" style={{ color: context.theme.primary_color }}>
                  {client.first_name} {client.last_name}
                </h2>
                <p className="mt-1 text-sm opacity-60">
                  {age === null ? "Edad sin registrar" : `${age} años`}
                </p>
              </div>
            </div>
            <Link
              href={`/dashboard/clients/${client.id}/edit`}
              className="rounded-full px-4 py-2.5 text-sm font-bold text-white"
              style={{ backgroundColor: context.theme.primary_color }}
            >
              Editar datos
            </Link>
          </div>

          <dl className="mt-8 grid gap-5 border-t border-black/5 pt-6 sm:grid-cols-2">
            <div>
              <dt className="text-xs font-bold uppercase tracking-wide opacity-50">Correo</dt>
              <dd className="mt-1 break-all text-sm font-semibold">{client.email || "Sin correo"}</dd>
            </div>
            <div>
              <dt className="text-xs font-bold uppercase tracking-wide opacity-50">Teléfono</dt>
              <dd className="mt-1 text-sm font-semibold">{client.phone || "Sin teléfono"}</dd>
            </div>
            <div>
              <dt className="text-xs font-bold uppercase tracking-wide opacity-50">Fecha de nacimiento</dt>
              <dd className="mt-1 text-sm font-semibold">
                {client.date_of_birth
                  ? new Intl.DateTimeFormat("es-MX", { dateStyle: "long" }).format(
                      new Date(`${client.date_of_birth}T12:00:00`)
                    )
                  : "Sin registrar"}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-bold uppercase tracking-wide opacity-50">Género</dt>
              <dd className="mt-1 text-sm font-semibold">{genderLabel(client.gender as ClientGender | null)}</dd>
            </div>
            <div>
              <dt className="text-xs font-bold uppercase tracking-wide opacity-50">Fecha de registro</dt>
              <dd className="mt-1 text-sm font-semibold">
                {new Intl.DateTimeFormat("es-MX", { dateStyle: "long" }).format(new Date(client.created_at))}
              </dd>
            </div>
          </dl>
        </section>

        <aside className="space-y-5">
          <section className="rounded-3xl border border-black/5 bg-white p-6 shadow-sm">
            <h2 className="text-base font-bold" style={{ color: context.theme.primary_color }}>
              Estado del asesorado
            </h2>
            <p className="mt-2 text-sm leading-6 opacity-65">
              Inactivos y archivados se conservan y no consumen espacios del límite de asesorados activos.
            </p>
            <div className="mt-5">
              <ClientStatusControl
                clientId={client.id}
                status={client.status as ClientStatus}
                primaryColor={context.theme.primary_color}
              />
            </div>
          </section>
          <section className="rounded-3xl border border-black/5 bg-white p-6 shadow-sm">
            <h2 className="text-base font-bold" style={{ color: context.theme.primary_color }}>
              Cuenta Nutria
            </h2>
            <p className="mt-2 text-sm leading-6 opacity-65">
              Este registro aún no está vinculado a un perfil. La relación se habilitará mediante una invitación aceptada, nunca por coincidencia de correo.
            </p>
          </section>
        </aside>
      </div>
      <Link href="/dashboard/clients" className="mt-6 inline-flex text-sm font-semibold underline underline-offset-4 opacity-65">
        Volver al listado
      </Link>
    </ClientModuleShell>
  );
}
