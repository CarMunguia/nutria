import Link from "next/link";
import { redirect } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ClientModuleShell } from "@/features/clients/components/client-module-shell";
import { getClientListData } from "@/features/clients/lib/queries";
import { requireClientModuleAccess } from "@/features/clients/lib/access";
import { clientStatuses, type ClientStatus } from "@/features/clients/types";
import { getCurrentUser } from "@/lib/supabase/auth-user";

type SearchParams = Record<string, string | string[] | undefined>;

function firstValue(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function parsePage(value: string | undefined): number {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? Math.min(parsed, 10000) : 1;
}

function formatDate(value: string): string {
  const date =
    /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T12:00:00`) : new Date(value);
  return new Intl.DateTimeFormat("es-MX", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

function initials(firstName: string, lastName: string): string {
  return `${firstName[0] ?? ""}${lastName[0] ?? ""}`.toLocaleUpperCase("es-MX");
}

function statusStyle(status: ClientStatus): string {
  if (status === "active") return "bg-emerald-50 text-emerald-800";
  if (status === "inactive") return "bg-amber-50 text-amber-800";
  return "bg-stone-100 text-stone-600";
}

function statusLabel(status: ClientStatus): string {
  if (status === "active") return "Activo";
  if (status === "inactive") return "Inactivo";
  return "Archivado";
}

function pageHref(
  page: number,
  search: string,
  status: ClientStatus | "all",
  sort: string
): string {
  const params = new URLSearchParams();
  if (search) params.set("q", search);
  if (status !== "all") params.set("status", status);
  if (sort !== "recent") params.set("sort", sort);
  params.set("page", String(page));
  return `/dashboard/clients?${params.toString()}`;
}

export default async function ClientsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const query = await searchParams;
  const { supabase, user } = await getCurrentUser();
  if (!user) redirect("/login");
  await requireClientModuleAccess(supabase, user);

  const rawStatus = firstValue(query.status);
  const status: ClientStatus | "all" = clientStatuses.includes(
    rawStatus as ClientStatus
  )
    ? (rawStatus as ClientStatus)
    : "all";
  const rawSort = firstValue(query.sort);
  const sort = rawSort === "oldest" || rawSort === "name" ? rawSort : "recent";
  const search = (firstValue(query.q) ?? "").slice(0, 100);
  const requestedPage = parsePage(firstValue(query.page));
  const data = await getClientListData({
    supabase,
    userId: user.id,
    search,
    status,
    sort,
    page: requestedPage,
  });
  if (requestedPage > data.pageCount) {
    redirect(pageHref(data.pageCount, search, status, sort));
  }
  const reachedClientLimit =
    data.context.hasValidSubscription &&
    data.context.maxClients !== null &&
    data.active >= data.context.maxClients;

  return (
    <ClientModuleShell
      context={data.context}
      title="Asesorados"
      description="Administra las personas de tu organización y consulta de un vistazo su estado y próxima fecha de pago."
    >
      {firstValue(query.created) === "1" && (
        <p role="status" className="mb-5 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-900">
          El asesorado y su expediente inicial se guardaron correctamente.
        </p>
      )}

      {!data.context.hasValidSubscription && (
        <div role="alert" className="mb-5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
          No hay una suscripción vigente para esta organización. Puedes consultar los registros, pero no registrar asesorados.{" "}
          <Link href="/#planes" className="font-bold underline underline-offset-2">
            Consultar planes
          </Link>
        </div>
      )}
      {reachedClientLimit && (
        <div role="status" className="mb-5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
          Llegaste al límite de {data.context.maxClients} asesorados activos de tu plan. Desactiva o archiva un asesorado, o{" "}
          <Link href="/#planes" className="font-bold underline underline-offset-2">
            consulta las opciones de suscripción
          </Link>.
        </div>
      )}

      <section aria-label="Resumen de asesorados" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          ["Total", data.total, "Registros en la organización"],
          [
            "Activos",
            data.active,
            !data.context.hasValidSubscription
              ? "Sin suscripción vigente"
              : data.context.maxClients === null
                ? "Sin límite establecido"
                : `Límite ${data.context.maxClients}`,
          ],
          ["Inactivos", data.inactive, "No consumen espacios activos"],
          ["Archivados", data.archived, "Registros conservados"],
        ].map(([label, value, note]) => (
          <article key={label} className="rounded-2xl border border-black/5 bg-white p-5 shadow-sm">
            <p className="text-sm font-semibold opacity-65">{label}</p>
            <p className="mt-2 text-3xl font-bold" style={{ color: data.context.theme.primary_color }}>{value}</p>
            <p className="mt-1 text-xs opacity-55">{note}</p>
          </article>
        ))}
      </section>

      <section className="mt-6 rounded-2xl border border-black/5 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <form method="get" className="grid flex-1 gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(14rem,1fr)_11rem_11rem_auto]">
            <label className="text-xs font-bold uppercase tracking-wide opacity-60">
              Buscar
              <span className="relative mt-2 block">
                <span aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 opacity-45">
                  <svg viewBox="0 0 24 24" fill="none" className="h-4 w-4" stroke="currentColor" strokeWidth="2">
                    <circle cx="11" cy="11" r="7" />
                    <path d="m20 20-4-4" />
                  </svg>
                </span>
                <input
                  name="q"
                  defaultValue={search}
                  placeholder="Nombre o correo"
                  className="w-full rounded-xl border border-black/10 py-2.5 pl-9 pr-3 text-sm font-normal normal-case tracking-normal outline-none focus:border-[#1E4D3B]"
                />
              </span>
            </label>
            <label className="text-xs font-bold uppercase tracking-wide opacity-60">
              Estado
              <select
                name="status"
                defaultValue={status}
                className="mt-2 w-full rounded-xl border border-black/10 bg-white px-3 py-2.5 text-sm font-normal normal-case tracking-normal outline-none focus:border-[#1E4D3B]"
              >
                <option value="all">Todos</option>
                <option value="active">Activos</option>
                <option value="inactive">Inactivos</option>
                <option value="archived">Archivados</option>
              </select>
            </label>
            <label className="text-xs font-bold uppercase tracking-wide opacity-60">
              Ordenar
              <select
                name="sort"
                defaultValue={sort}
                className="mt-2 w-full rounded-xl border border-black/10 bg-white px-3 py-2.5 text-sm font-normal normal-case tracking-normal outline-none focus:border-[#1E4D3B]"
              >
                <option value="recent">Más recientes</option>
                <option value="oldest">Más antiguos</option>
                <option value="name">Nombre</option>
              </select>
            </label>
            <Button type="submit" variant="secondary" className="self-end px-5 py-2.5 text-sm">
              Aplicar
            </Button>
          </form>

          {data.context.hasValidSubscription ? (
            <Link
              href="/dashboard/clients/new"
              className="inline-flex items-center justify-center rounded-full px-5 py-3 text-sm font-bold text-white transition hover:brightness-90"
              style={{ backgroundColor: data.context.theme.primary_color }}
            >
              + Nuevo asesorado
            </Link>
          ) : (
            <span
              aria-disabled="true"
              className="inline-flex cursor-not-allowed items-center justify-center rounded-full px-5 py-3 text-sm font-bold text-white opacity-50"
              style={{ backgroundColor: data.context.theme.primary_color }}
            >
              + Nuevo asesorado
            </span>
          )}
        </div>
      </section>

      <section aria-label="Listado de asesorados" className="mt-5 overflow-hidden rounded-2xl border border-black/5 bg-white shadow-sm">
        {data.clients.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#E6F1F2] text-2xl" aria-hidden="true">
              ♧
            </div>
            <h2 className="mt-4 text-lg font-bold" style={{ color: data.context.theme.primary_color }}>
              {data.matching === 0 && !search && status === "all" ? "Aún no tienes asesorados" : "No encontramos resultados"}
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 opacity-65">
              {data.matching === 0 && !search && status === "all"
                ? "Registra a tu primer asesorado para comenzar a organizar su información."
                : "Prueba con otro nombre, correo o filtro."}
            </p>
            {data.matching === 0 && !search && status === "all" && data.context.hasValidSubscription && (
              <Link
                href="/dashboard/clients/new"
                className="mt-5 inline-flex rounded-full px-5 py-3 text-sm font-bold text-white"
                style={{ backgroundColor: data.context.theme.primary_color }}
              >
                Registrar primer asesorado
              </Link>
            )}
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px] text-left text-sm">
                <thead className="bg-[#F8F8F5] text-xs uppercase tracking-wide opacity-60">
                  <tr>
                    <th scope="col" className="px-5 py-4 font-bold">Asesorado</th>
                    <th scope="col" className="px-5 py-4 font-bold">Teléfono</th>
                    <th scope="col" className="px-5 py-4 font-bold">Estado</th>
                    <th scope="col" className="px-5 py-4 font-bold">Registro</th>
                    <th scope="col" className="px-5 py-4 font-bold">Próximo pago</th>
                    <th scope="col" className="px-5 py-4 font-bold">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/5">
                  {data.clients.map((client) => (
                    <tr key={client.id} className="transition hover:bg-[#F6F1E7]/45">
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          {client.avatar_url ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={client.avatar_url} alt="" className="h-11 w-11 rounded-full object-cover" />
                          ) : (
                            <span
                              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white"
                              style={{ backgroundColor: data.context.theme.primary_color }}
                              aria-hidden="true"
                            >
                              {initials(client.first_name, client.last_name)}
                            </span>
                          )}
                          <span className="min-w-0">
                            <Link
                              href={`/dashboard/clients/${client.id}`}
                              className="block truncate font-bold hover:underline"
                              style={{ color: data.context.theme.primary_color }}
                            >
                              {client.first_name} {client.last_name}
                            </Link>
                            <span className="block truncate text-xs opacity-60">
                              {client.email || "Sin correo"}
                            </span>
                          </span>
                        </div>
                      </td>
                      <td className="px-5 py-4">{client.phone || <span className="opacity-45">—</span>}</td>
                      <td className="px-5 py-4">
                        <span className={`inline-flex rounded-full px-3 py-1 text-xs font-bold ${statusStyle(client.status)}`}>
                          {statusLabel(client.status)}
                        </span>
                      </td>
                      <td className="px-5 py-4">{formatDate(client.created_at)}</td>
                      <td className="px-5 py-4">
                        {data.upcomingPayments.has(client.id)
                          ? formatDate(data.upcomingPayments.get(client.id)!)
                          : <span className="opacity-45">Sin pagos próximos</span>}
                      </td>
                      <td className="px-5 py-4">
                        <Link
                          href={`/dashboard/clients/${client.id}`}
                          className="font-semibold underline underline-offset-4"
                          style={{ color: data.context.theme.primary_color }}
                        >
                          Consultar
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <footer className="flex flex-col gap-3 border-t border-black/5 px-5 py-4 text-sm sm:flex-row sm:items-center sm:justify-between">
              <p className="opacity-60">
                {data.matching} resultado{data.matching === 1 ? "" : "s"} · Página {data.page} de {data.pageCount}
              </p>
              <div className="flex gap-2">
                {data.page > 1 && (
                  <Link href={pageHref(data.page - 1, search, status, sort)} className="rounded-full border border-black/10 px-4 py-2 font-semibold hover:bg-black/5">
                    Anterior
                  </Link>
                )}
                {data.page < data.pageCount && (
                  <Link href={pageHref(data.page + 1, search, status, sort)} className="rounded-full border border-black/10 px-4 py-2 font-semibold hover:bg-black/5">
                    Siguiente
                  </Link>
                )}
              </div>
            </footer>
          </>
        )}
      </section>
    </ClientModuleShell>
  );
}
