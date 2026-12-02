import { requirePlatformAdmin } from "@/features/admin/lib/authorization";

async function exactCount(
  supabase: Awaited<ReturnType<typeof import("@/lib/supabase/server").createClient>>,
  table: "profile" | "organization" | "organization_subscription"
) {
  const { count, error } = await supabase
    .from(table)
    .select("*", { count: "exact", head: true });
  if (error) throw new Error(`No se pudo contar ${table}: ${error.message}`);
  return count ?? 0;
}

export default async function AdminDashboardPage() {
  const { supabase } = await requirePlatformAdmin();

  const [totalUsers, totalOrganizations, totalSubscriptions] = await Promise.all([
    exactCount(supabase, "profile"),
    exactCount(supabase, "organization"),
    exactCount(supabase, "organization_subscription"),
  ]);

  const [{ count: trialSubscriptions }, { count: activeSubscriptions }] = await Promise.all([
    supabase
      .from("organization_subscription")
      .select("*", { count: "exact", head: true })
      .eq("status", "trialing"),
    supabase
      .from("organization_subscription")
      .select("*", { count: "exact", head: true })
      .eq("status", "active"),
  ]);

  const [{ data: recentProfiles }, { data: recentOrganizations }, { data: recentSubscriptions }] =
    await Promise.all([
      supabase
        .from("profile")
        .select("id,first_name,last_name,avatar_url,created_at")
        .order("created_at", { ascending: false })
        .limit(5),
      supabase
        .from("organization")
        .select("id,name,type,logo_url,created_at")
        .order("created_at", { ascending: false })
        .limit(5),
      supabase
        .from("organization_subscription")
        .select("id,organization_id,status,started_at,trial_ends_at,current_period_ends_at")
        .order("started_at", { ascending: false })
        .limit(5),
    ]);

  const organizationIds = [...new Set((recentSubscriptions ?? []).map((item) => item.organization_id))];
  const { data: subscriptionOrganizations } =
    organizationIds.length > 0
      ? await supabase.from("organization").select("id,name").in("id", organizationIds)
      : { data: [] };

  const indicators = [
    { label: "Usuarios registrados", value: totalUsers },
    { label: "Organizaciones", value: totalOrganizations },
    { label: "Suscripciones activas", value: activeSubscriptions ?? 0 },
    { label: "En periodo de prueba", value: trialSubscriptions ?? 0 },
  ];

  return (
    <div className="space-y-7">
      <section>
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#9A6A47]">
          Resumen global
        </p>
        <h2 className="mt-2 text-3xl font-bold tracking-tight text-[#1E4D3B]">
          Operación de la plataforma
        </h2>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {indicators.map((indicator) => (
          <article
            key={indicator.label}
            className="rounded-2xl border border-[#1E4D3B]/10 bg-white p-5 shadow-sm"
          >
            <p className="text-sm font-semibold text-[#1F2A24]/55">{indicator.label}</p>
            <p className="mt-3 text-4xl font-bold tracking-tight text-[#1E4D3B]">{indicator.value}</p>
          </article>
        ))}
      </section>

      <section className="grid gap-5 xl:grid-cols-3">
        <article className="rounded-2xl border border-[#1E4D3B]/10 bg-white p-5 shadow-sm">
          <h3 className="font-bold text-[#1E4D3B]">Usuarios recientes</h3>
          <div className="mt-4 space-y-3">
            {(recentProfiles ?? []).map((profile) => (
              <div key={profile.id} className="flex items-center gap-3 border-b border-[#1E4D3B]/7 pb-3 last:border-0">
                {profile.avatar_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={profile.avatar_url} alt="" className="h-9 w-9 rounded-full object-cover" />
                ) : (
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#E6F1F2] text-xs font-bold text-[#1E4D3B]">
                    {[profile.first_name, profile.last_name].filter(Boolean).join(" ").slice(0, 2).toUpperCase()}
                  </span>
                )}
                <span className="min-w-0">
                  <span className="block truncate text-sm font-bold">
                    {[profile.first_name, profile.last_name].filter(Boolean).join(" ") || "Usuario"}
                  </span>
                  <span className="block text-xs text-[#1F2A24]/45">
                    {new Date(profile.created_at).toLocaleDateString("es-MX")}
                  </span>
                </span>
              </div>
            ))}
            {(recentProfiles ?? []).length === 0 && (
              <p className="text-sm text-[#1F2A24]/50">No hay usuarios registrados disponibles.</p>
            )}
          </div>
        </article>

        <article className="rounded-2xl border border-[#1E4D3B]/10 bg-white p-5 shadow-sm">
          <h3 className="font-bold text-[#1E4D3B]">Organizaciones recientes</h3>
          <div className="mt-4 space-y-3">
            {(recentOrganizations ?? []).map((organization) => (
              <div key={organization.id} className="flex items-center gap-3 border-b border-[#1E4D3B]/7 pb-3 last:border-0">
                {organization.logo_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={organization.logo_url} alt="" className="h-9 w-9 rounded-xl object-contain" />
                ) : (
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F6F1E7] text-xs font-bold text-[#9A6A47]">
                    {organization.name.slice(0, 2).toUpperCase()}
                  </span>
                )}
                <span className="min-w-0">
                  <span className="block truncate text-sm font-bold">{organization.name}</span>
                  <span className="block text-xs text-[#1F2A24]/45">
                    {organization.type} · {new Date(organization.created_at).toLocaleDateString("es-MX")}
                  </span>
                </span>
              </div>
            ))}
            {(recentOrganizations ?? []).length === 0 && (
              <p className="text-sm text-[#1F2A24]/50">No hay organizaciones registradas.</p>
            )}
          </div>
        </article>

        <article className="rounded-2xl border border-[#1E4D3B]/10 bg-white p-5 shadow-sm">
          <h3 className="font-bold text-[#1E4D3B]">Suscripciones recientes</h3>
          <div className="mt-4 space-y-3">
            {(recentSubscriptions ?? []).map((subscription) => {
              const organization = subscriptionOrganizations?.find(
                (item) => item.id === subscription.organization_id
              );
              return (
                <div key={subscription.id} className="border-b border-[#1E4D3B]/7 pb-3 last:border-0">
                  <p className="text-sm font-bold">{organization?.name ?? "Organización"}</p>
                  <p className="mt-1 text-xs text-[#1F2A24]/50">
                    {subscription.status === "trialing" ? "Periodo de prueba" : subscription.status}
                    {subscription.started_at
                      ? ` · ${new Date(subscription.started_at).toLocaleDateString("es-MX")}`
                      : ""}
                  </p>
                </div>
              );
            })}
            {(recentSubscriptions ?? []).length === 0 && (
              <p className="text-sm text-[#1F2A24]/50">No hay suscripciones registradas.</p>
            )}
          </div>
        </article>
      </section>

      {totalSubscriptions === 0 && (
        <p className="rounded-2xl border border-dashed border-[#1E4D3B]/20 bg-white/50 px-5 py-4 text-sm text-[#1F2A24]/55">
          Las gráficas estarán disponibles cuando existan suficientes datos de suscripciones y crecimiento.
        </p>
      )}
    </div>
  );
}
