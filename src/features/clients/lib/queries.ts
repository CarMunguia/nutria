import "server-only";

import { getClientManagementContext } from "@/features/clients/lib/context";
import type { ClientListItem, ClientStatus } from "@/features/clients/types";
import type { createClient } from "@/lib/supabase/server";

const pageSize = 20;
type SupabaseClient = Awaited<ReturnType<typeof createClient>>;

export type ClientListData = {
  clients: ClientListItem[];
  upcomingPayments: Map<string, string>;
  page: number;
  pageCount: number;
  total: number;
  matching: number;
  active: number;
  inactive: number;
  archived: number;
  context: Awaited<ReturnType<typeof getClientManagementContext>>;
};

export async function getClientListData(params: {
  supabase: SupabaseClient;
  userId: string;
  search: string;
  status: ClientStatus | "all";
  sort: "recent" | "oldest" | "name";
  page: number;
}): Promise<ClientListData> {
  const { supabase, userId } = params;
  const context = await getClientManagementContext(supabase, userId);
  const start = (params.page - 1) * pageSize;
  let clientsQuery = supabase
    .from("client")
    .select("id,first_name,last_name,email,phone,avatar_url,status,created_at", {
      count: "exact",
    })
    .eq("organization_id", context.organization.id);

  if (params.status !== "all") {
    clientsQuery = clientsQuery.eq("status", params.status);
  }

  const search = params.search
    .normalize("NFC")
    .replace(/[^\p{L}\p{N}@.+\-\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 100);

  if (search) {
    const pattern = `%${search.replace(/[*%_]/g, "")}%`;
    clientsQuery = clientsQuery.or(
      `first_name.ilike.${pattern},last_name.ilike.${pattern},email.ilike.${pattern}`
    );
  }

  if (params.sort === "name") {
    clientsQuery = clientsQuery
      .order("last_name", { ascending: true })
      .order("first_name", { ascending: true });
  } else {
    clientsQuery = clientsQuery.order("created_at", {
      ascending: params.sort === "oldest",
    });
  }

  const [
    { data: clients, count, error: clientsError },
    { count: active, error: activeError },
    { count: inactive, error: inactiveError },
    { count: archived, error: archivedError },
  ] = await Promise.all([
    clientsQuery.range(start, start + pageSize - 1),
    supabase
      .from("client")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", context.organization.id)
      .eq("status", "active"),
    supabase
      .from("client")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", context.organization.id)
      .eq("status", "inactive"),
    supabase
      .from("client")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", context.organization.id)
      .eq("status", "archived"),
  ]);

  if (clientsError) throw new Error(`No se pudo cargar el listado: ${clientsError.message}`);
  if (activeError) throw new Error(`No se pudo contar asesorados activos: ${activeError.message}`);
  if (inactiveError) {
    throw new Error(`No se pudo contar asesorados inactivos: ${inactiveError.message}`);
  }
  if (archivedError) {
    throw new Error(`No se pudo contar asesorados archivados: ${archivedError.message}`);
  }

  const rows = (clients ?? []) as ClientListItem[];
  const upcomingPayments = new Map<string, string>();
  const clientIds = rows.map((client) => client.id);

  if (clientIds.length > 0) {
    const today = new Date().toISOString().slice(0, 10);
    const { data: services, error: servicesError } = await supabase
      .from("client_service")
      .select("client_id,next_payment_date")
      .in("client_id", clientIds)
      .eq("status", "active")
      .gte("next_payment_date", today)
      .order("next_payment_date", { ascending: true });

    if (servicesError) {
      throw new Error(`No se pudieron cargar las próximas fechas de pago: ${servicesError.message}`);
    }

    for (const service of services ?? []) {
      if (service.next_payment_date && !upcomingPayments.has(service.client_id)) {
        upcomingPayments.set(service.client_id, service.next_payment_date);
      }
    }
  }

  const matching = count ?? 0;
  const total = (active ?? 0) + (inactive ?? 0) + (archived ?? 0);
  return {
    clients: rows,
    upcomingPayments,
    page: params.page,
    pageCount: Math.max(1, Math.ceil(matching / pageSize)),
    total,
    matching,
    active: active ?? 0,
    inactive: inactive ?? 0,
    archived: archived ?? 0,
    context,
  };
}
