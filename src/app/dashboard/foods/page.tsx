import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/supabase/auth-user";
import { getOrganizationFoodContext } from "@/features/foods/lib/context";
import { getFoodCatalogData } from "@/features/foods/queries";
import { OrganizationWorkspaceShell } from "@/features/organizations/components/organization-workspace-shell";
import { toggleFood } from "@/features/foods/actions";

export const instant = false;

type SearchParams = Record<string, string | string[] | undefined>;
function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function OrganizationFoodsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const query = await searchParams;
  const { supabase, user } = await getCurrentUser();
  if (!user) redirect("/login");
  const context = await getOrganizationFoodContext(supabase, user.id);
  const search = (first(query.q) ?? "").slice(0, 100);
  const type = ["generic", "branded", "recipe"].includes(first(query.type) ?? "") ? first(query.type)! : "all";
  const origin = ["global", "organization"].includes(first(query.origin) ?? "") ? first(query.origin)! : "all";
  const status = ["active", "inactive"].includes(first(query.status) ?? "") ? first(query.status)! : "all";
  const page = Math.max(1, Math.min(10000, Number(first(query.page)) || 1));

  let data = await getFoodCatalogData(supabase, "organization", context.organization.id, {
    page,
    search,
    type,
    status,
    origin: origin as "global" | "organization" | "all",
  });

  return (
    <OrganizationWorkspaceShell
      organization={context.organization}
      theme={context.theme}
      section="foods"
      title="Catálogo de alimentos"
      description="Consulta el catálogo global de Nutria y administra los alimentos personalizados de tu organización."
    >
      <div className="mb-5 flex flex-wrap justify-end gap-2">
        <Link href="/dashboard/foods/categories" className="rounded-full border border-[#1E4D3B]/20 px-5 py-3 text-sm font-bold text-[#1E4D3B]">
          Categorías y marcas
        </Link>
        {context.canManage && (
          <Link href="/dashboard/foods/new" className="rounded-full bg-[#1E4D3B] px-5 py-3 text-sm font-bold text-white">
            Crear alimento propio
          </Link>
        )}
      </div>

      <section className="rounded-2xl border border-black/5 bg-white p-4 shadow-sm">
        <form method="get" className="grid gap-3 md:grid-cols-[1fr_9rem_9rem_9rem_auto]">
          <input name="q" defaultValue={search} placeholder="Buscar por nombre" className="rounded-xl border border-black/10 px-4 py-2.5 text-sm" />
          <select name="origin" defaultValue={origin} className="rounded-xl border border-black/10 bg-white px-3 py-2.5 text-sm">
            <option value="all">Todos los orígenes</option>
            <option value="global">Catálogo Nutria</option>
            <option value="organization">Mi organización</option>
          </select>
          <select name="type" defaultValue={type} className="rounded-xl border border-black/10 bg-white px-3 py-2.5 text-sm">
            <option value="all">Todos los tipos</option>
            <option value="generic">Genérico</option>
            <option value="branded">De marca</option>
            <option value="recipe">Receta</option>
          </select>
          <select name="status" defaultValue={status} className="rounded-xl border border-black/10 bg-white px-3 py-2.5 text-sm">
            <option value="all">Todos</option>
            <option value="active">Activos</option>
            <option value="inactive">Inactivos</option>
          </select>
          <button className="rounded-xl bg-[#E6F1F2] px-4 py-2.5 text-sm font-bold" style={{ color: context.theme.primary_color }}>Filtrar</button>
        </form>

        <div className="mt-5 overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="border-b border-black/10 text-xs uppercase tracking-wide text-[#1F2A24]/45">
              <tr><th className="py-3">Alimento</th><th>Origen</th><th>Tipo</th><th>Unidad</th><th>Calorías</th><th>Estado</th><th>Acciones</th></tr>
            </thead>
            <tbody>
              {data.foods.map((food) => {
                const own = food.organization_id === context.organization.id;
                return (
                  <tr key={food.id} className="border-b border-black/7 last:border-0">
                    <td className="py-4 font-bold" style={{ color: context.theme.primary_color }}>{food.name}</td>
                    <td>
                      <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${own ? "bg-[#E6F1F2] text-[#1E4D3B]" : "bg-[#F6F1E7] text-[#9A6A47]"}`}>
                        {own ? "Mi organización" : "Nutria"}
                      </span>
                    </td>
                    <td>{food.food_type}</td>
                    <td>{food.base_unit}</td>
                    <td>{food.calories}</td>
                    <td>{food.is_active ? "Activo" : "Inactivo"}</td>
                    <td>
                      {own && context.canManage ? (
                        <div className="flex gap-2">
                          <Link href={`/dashboard/foods/${food.id}/edit`} className="font-bold underline">Editar</Link>
                          {food.food_type === "recipe" && (
                            <Link href={`/dashboard/foods/${food.id}/recipe`} className="font-bold underline">Receta</Link>
                          )}
                          <form action={toggleFood}>
                            <input type="hidden" name="scope" value="organization" />
                            <input type="hidden" name="organization_id" value={context.organization.id} />
                            <input type="hidden" name="id" value={food.id} />
                            <input type="hidden" name="is_active" value={String(food.is_active)} />
                            <button className="font-bold text-[#9A6A47]">{food.is_active ? "Desactivar" : "Reactivar"}</button>
                          </form>
                        </div>
                      ) : <span className="text-[#1F2A24]/40">Solo consulta</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {data.foods.length === 0 && <p className="py-10 text-center text-sm text-[#1F2A24]/50">No hay alimentos disponibles.</p>}
        </div>
      </section>

    </OrganizationWorkspaceShell>
  );
}
