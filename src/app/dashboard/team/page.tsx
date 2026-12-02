import Link from "next/link";
import { redirect } from "next/navigation";
import { OrganizationWorkspaceShell } from "@/features/organizations/components/organization-workspace-shell";
import { getOrganizationTeamDirectory } from "@/features/team/lib/queries";
import {
  organizationMemberStatuses,
  organizationRoles,
  type OrganizationMemberStatus,
  type OrganizationRole,
} from "@/features/team/types";
import { getCurrentUser } from "@/lib/supabase/auth-user";

type SearchParams = Record<string, string | string[] | undefined>;

function firstValue(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function roleLabel(role: OrganizationRole): string {
  if (role === "owner") return "Propietario";
  if (role === "admin") return "Administrador";
  if (role === "assistant") return "Asistente";
  return "Profesional";
}

function specialtyLabel(specialty: string | null): string {
  if (specialty === "nutrition") return "Nutrición";
  if (specialty === "fitness") return "Fitness";
  if (specialty === "both") return "Nutrición y fitness";
  if (specialty === "other") return "Otra especialidad";
  return "Especialidad sin registrar";
}

function statusLabel(status: OrganizationMemberStatus): string {
  if (status === "active") return "Activo";
  if (status === "pending") return "Pendiente";
  if (status === "suspended") return "Suspendido";
  return "Retirado";
}

function statusClass(status: OrganizationMemberStatus): string {
  if (status === "active") return "bg-emerald-50 text-emerald-800";
  if (status === "pending") return "bg-sky-50 text-sky-800";
  if (status === "suspended") return "bg-amber-50 text-amber-800";
  return "bg-stone-100 text-stone-600";
}

function initials(firstName: string, lastName: string): string {
  return `${firstName[0] ?? ""}${lastName[0] ?? ""}`.toLocaleUpperCase("es-MX");
}

function formatDate(value: string | null): string {
  if (!value) return "Sin fecha";
  return new Intl.DateTimeFormat("es-MX", { dateStyle: "medium" }).format(new Date(value));
}

export default async function TeamDirectoryPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const query = await searchParams;
  const { supabase, user } = await getCurrentUser();
  if (!user) redirect("/login");

  const { context, members } = await getOrganizationTeamDirectory(supabase, user.id);
  const search = (firstValue(query.q) ?? "").trim().slice(0, 100).toLocaleLowerCase("es-MX");
  const rawRole = firstValue(query.role);
  const roleFilter = organizationRoles.includes(rawRole as OrganizationRole)
    ? (rawRole as OrganizationRole)
    : "all";
  const rawStatus = firstValue(query.status);
  const statusFilter = organizationMemberStatuses.includes(rawStatus as OrganizationMemberStatus)
    ? (rawStatus as OrganizationMemberStatus)
    : "all";

  const filteredMembers = members.filter((member) => {
    const matchesSearch =
      !search ||
      `${member.first_name} ${member.last_name} ${member.email ?? ""}`
        .toLocaleLowerCase("es-MX")
        .includes(search);
    return (
      matchesSearch &&
      (roleFilter === "all" || member.role === roleFilter) &&
      (statusFilter === "all" || member.status === statusFilter)
    );
  });
  const activeCount = members.filter((member) => member.status === "active").length;
  const activeProfessionalCount = members.filter(
    (member) => member.role === "professional" && member.status === "active"
  ).length;
  const assistantCount = members.filter(
    (member) => member.role === "assistant" && member.status === "active"
  ).length;

  return (
    <OrganizationWorkspaceShell
      organization={context.organization}
      theme={context.theme}
      section="team"
      title="Gestión de profesionales"
      description="Consulta los integrantes de tu organización, sus roles, especialidades y clientes asignados."
    >
      <section aria-label="Resumen del equipo" className="grid gap-3 sm:grid-cols-3">
        {[
          ["Integrantes activos", activeCount],
          ["Profesionales activos", activeProfessionalCount],
          ["Asistentes activos", assistantCount],
        ].map(([label, count]) => (
          <article key={label} className="rounded-2xl border border-black/5 bg-white p-5 shadow-sm">
            <p className="text-sm font-semibold opacity-65">{label}</p>
            <p className="mt-2 text-3xl font-bold" style={{ color: context.theme.primary_color }}>
              {count}
            </p>
          </article>
        ))}
      </section>

      <section className="mt-6 rounded-2xl border border-black/5 bg-white p-4 shadow-sm sm:p-5">
        <form method="get" className="grid gap-3 sm:grid-cols-[minmax(14rem,1fr)_12rem_12rem_auto] sm:items-end">
          <label className="text-xs font-bold uppercase tracking-wide opacity-60">
            Buscar integrante
            <input
              name="q"
              defaultValue={firstValue(query.q) ?? ""}
              placeholder="Nombre o correo"
              className="mt-2 w-full rounded-xl border border-black/10 px-4 py-2.5 text-sm font-normal normal-case tracking-normal outline-none focus:border-[#1E4D3B]"
            />
          </label>
          <label className="text-xs font-bold uppercase tracking-wide opacity-60">
            Rol
            <select
              name="role"
              defaultValue={roleFilter}
              className="mt-2 w-full rounded-xl border border-black/10 bg-white px-3 py-2.5 text-sm font-normal normal-case tracking-normal outline-none focus:border-[#1E4D3B]"
            >
              <option value="all">Todos los roles</option>
              {organizationRoles.map((role) => (
                <option key={role} value={role}>
                  {roleLabel(role)}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs font-bold uppercase tracking-wide opacity-60">
            Estado
            <select
              name="status"
              defaultValue={statusFilter}
              className="mt-2 w-full rounded-xl border border-black/10 bg-white px-3 py-2.5 text-sm font-normal normal-case tracking-normal outline-none focus:border-[#1E4D3B]"
            >
              <option value="all">Todos los estados</option>
              {organizationMemberStatuses.map((status) => (
                <option key={status} value={status}>
                  {statusLabel(status)}
                </option>
              ))}
            </select>
          </label>
          <button
            type="submit"
            className="rounded-full border border-black/10 px-5 py-2.5 text-sm font-bold transition hover:bg-black/5"
            style={{ color: context.theme.primary_color }}
          >
            Aplicar filtros
          </button>
        </form>
      </section>

      {filteredMembers.length === 0 ? (
        <section className="mt-5 rounded-2xl border border-black/5 bg-white px-6 py-16 text-center shadow-sm">
          <h2 className="text-lg font-bold" style={{ color: context.theme.primary_color }}>
            {members.length === 0 ? "Aún no hay integrantes" : "No encontramos integrantes"}
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 opacity-65">
            {members.length === 0
              ? "Cuando se unan profesionales o asistentes, aparecerán aquí."
              : "Prueba con otro nombre, correo, rol o estado."}
          </p>
        </section>
      ) : (
        <section aria-label="Integrantes de la organización" className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredMembers.map((member) => (
            <article
              key={member.member_id}
              className="rounded-2xl border border-black/5 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
            >
              <div className="flex items-start gap-4">
                {member.avatar_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={member.avatar_url}
                    alt=""
                    className="h-14 w-14 shrink-0 rounded-2xl object-cover"
                  />
                ) : (
                  <span
                    aria-hidden="true"
                    className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-lg font-bold text-white"
                    style={{ backgroundColor: context.theme.primary_color }}
                  >
                    {initials(member.first_name, member.last_name)}
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <Link
                    href={`/dashboard/team/${member.member_id}`}
                    className="block truncate text-base font-bold hover:underline"
                    style={{ color: context.theme.primary_color }}
                  >
                    {member.first_name} {member.last_name}
                  </Link>
                  <p className="mt-1 truncate text-sm opacity-65">
                    {member.email || "Correo no disponible"}
                  </p>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap gap-2">
                <span className="rounded-full bg-[#E6F1F2] px-3 py-1 text-xs font-bold text-[#1E4D3B]">
                  {roleLabel(member.role)}
                </span>
                <span className={`rounded-full px-3 py-1 text-xs font-bold ${statusClass(member.status)}`}>
                  {statusLabel(member.status)}
                </span>
              </div>

              {member.role === "professional" && (
                <p className="mt-3 text-sm opacity-70">{specialtyLabel(member.specialty)}</p>
              )}

              <div className="mt-5 flex items-center justify-between border-t border-black/5 pt-4 text-xs opacity-60">
                <span>
                  {member.role === "professional"
                    ? `${member.active_client_count} clientes asignados`
                    : `Se unió ${formatDate(member.joined_at ?? member.created_at)}`}
                </span>
                {member.role === "professional" && (
                  <span>{formatDate(member.joined_at ?? member.created_at)}</span>
                )}
              </div>
            </article>
          ))}
        </section>
      )}
      <p className="mt-4 text-xs opacity-55">
        {filteredMembers.length} de {members.length} integrantes
      </p>
    </OrganizationWorkspaceShell>
  );
}
