import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { OrganizationWorkspaceShell } from "@/features/organizations/components/organization-workspace-shell";
import { getOrganizationMemberProfile } from "@/features/team/lib/queries";
import {
  type OrganizationMemberStatus,
  type OrganizationRole,
} from "@/features/team/types";
import { getCurrentUser } from "@/lib/supabase/auth-user";

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value
  );
}

function roleLabel(role: OrganizationRole): string {
  if (role === "owner") return "Propietario";
  if (role === "admin") return "Administrador";
  if (role === "assistant") return "Asistente";
  return "Profesional";
}

function statusLabel(status: OrganizationMemberStatus): string {
  if (status === "active") return "Activo";
  if (status === "pending") return "Pendiente";
  if (status === "suspended") return "Suspendido";
  return "Retirado";
}

function specialtyLabel(specialty: string | null): string {
  if (specialty === "nutrition") return "Nutrición";
  if (specialty === "fitness") return "Fitness";
  if (specialty === "both") return "Nutrición y fitness";
  if (specialty === "other") return "Otra especialidad";
  return "Sin registrar";
}

function formatDate(value: string | null): string {
  if (!value) return "Sin fecha";
  return new Intl.DateTimeFormat("es-MX", { dateStyle: "long" }).format(new Date(value));
}

export default async function TeamMemberProfilePage({
  params,
}: {
  params: Promise<{ memberId: string }>;
}) {
  const { memberId } = await params;
  if (!isUuid(memberId)) notFound();

  const { supabase, user } = await getCurrentUser();
  if (!user) redirect("/login");

  const { context, member, clients } = await getOrganizationMemberProfile(
    supabase,
    user.id,
    memberId
  );
  if (!member) notFound();

  return (
    <OrganizationWorkspaceShell
      organization={context.organization}
      theme={context.theme}
      section="team"
      title={`${member.first_name} ${member.last_name}`}
      description="Perfil del integrante dentro de esta organización."
    >
      <Link
        href="/dashboard/team"
        className="mb-5 inline-flex text-sm font-semibold underline underline-offset-4 opacity-65"
      >
        Volver al directorio
      </Link>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(18rem,0.7fr)]">
        <section className="rounded-3xl border border-black/5 bg-white p-6 shadow-sm sm:p-8">
          <div className="flex items-center gap-4">
            {member.avatar_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={member.avatar_url} alt="" className="h-20 w-20 rounded-2xl object-cover" />
            ) : (
              <span
                aria-hidden="true"
                className="flex h-20 w-20 items-center justify-center rounded-2xl text-2xl font-bold text-white"
                style={{ backgroundColor: context.theme.primary_color }}
              >
                {`${member.first_name[0] ?? ""}${member.last_name[0] ?? ""}`.toLocaleUpperCase("es-MX")}
              </span>
            )}
            <div className="min-w-0">
              <span className="inline-flex rounded-full bg-[#E6F1F2] px-3 py-1 text-xs font-bold text-[#1E4D3B]">
                {roleLabel(member.role)}
              </span>
              <h2 className="mt-2 truncate text-xl font-bold" style={{ color: context.theme.primary_color }}>
                {member.first_name} {member.last_name}
              </h2>
              <p className="mt-1 break-all text-sm opacity-65">{member.email || "Correo no disponible"}</p>
            </div>
          </div>

          <dl className="mt-8 grid gap-5 border-t border-black/5 pt-6 sm:grid-cols-2">
            <div>
              <dt className="text-xs font-bold uppercase tracking-wide opacity-50">Estado en organización</dt>
              <dd className="mt-1 text-sm font-semibold">{statusLabel(member.status)}</dd>
            </div>
            <div>
              <dt className="text-xs font-bold uppercase tracking-wide opacity-50">Especialidad</dt>
              <dd className="mt-1 text-sm font-semibold">
                {member.role === "professional" ? specialtyLabel(member.specialty) : "No aplica"}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-bold uppercase tracking-wide opacity-50">Fecha de incorporación</dt>
              <dd className="mt-1 text-sm font-semibold">
                {formatDate(member.joined_at ?? member.created_at)}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-bold uppercase tracking-wide opacity-50">Teléfono</dt>
              <dd className="mt-1 text-sm font-semibold">{member.phone || "No registrado"}</dd>
            </div>
          </dl>
        </section>

        <aside className="rounded-3xl border border-black/5 bg-white p-6 shadow-sm">
          <h2 className="text-base font-bold" style={{ color: context.theme.primary_color }}>
            Clientes asignados
          </h2>
          {member.role !== "professional" ? (
            <p className="mt-3 text-sm leading-6 opacity-65">
              Los clientes se asignan a integrantes con rol profesional.
            </p>
          ) : clients.length === 0 ? (
            <p className="mt-3 text-sm leading-6 opacity-65">
              Este profesional no tiene clientes con una asignación activa.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-black/5">
              {clients.map((client) => (
                <li key={client.client_id} className="py-3 first:pt-0 last:pb-0">
                  <p className="font-semibold">
                    {client.first_name} {client.last_name}
                  </p>
                  <p className="mt-1 text-xs opacity-60">
                    {client.email || client.phone || "Sin datos de contacto"}
                  </p>
                  <p className="mt-1 text-xs opacity-50">
                    Asignado {formatDate(client.assigned_at)}
                  </p>
                </li>
              ))}
            </ul>
          )}
          {member.role === "professional" && (
            <p className="mt-5 rounded-xl bg-[#F6F1E7]/70 p-3 text-xs leading-5 opacity-70">
              Aquí se muestran solo datos básicos. El acceso a expedientes y la administración de asignaciones se integrarán con sus controles de permisos en la siguiente etapa.
            </p>
          )}
        </aside>
      </div>
    </OrganizationWorkspaceShell>
  );
}
