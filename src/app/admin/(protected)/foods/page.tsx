import Link from "next/link";
import { requirePlatformAdmin } from "@/features/admin/lib/authorization";
import { getFoodCatalogData } from "@/features/foods/queries";
import { toggleFood } from "@/features/foods/actions";

type SearchParams = Record<string, string | string[] | undefined>;
function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export const instant = false;

export default async function AdminFoodsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const query = await searchParams;
  const { supabase } = await requirePlatformAdmin();
  const search = (first(query.q) ?? "").slice(0, 100);
  const type = ["generic", "branded", "recipe"].includes(first(query.type) ?? "") ? first(query.type)! : "all";
  const status = ["active", "inactive"].includes(first(query.status) ?? "") ? first(query.status)! : "all";
  const page = Math.max(1, Math.min(10000, Number(first(query.page)) || 1));
  const { foods, pageCount } = await getFoodCatalogData(supabase, "global", null, { page, search, type, status });

  const [{ count: total }, { count: generic }, { count: branded }, { count: recipes }, { count: active }, { count: inactive }] =
    await Promise.all([
      supabase.from("food").select("*", { count: "exact", head: true }).is("organization_id", null),
      supabase.from("food").select("*", { count: "exact", head: true }).is("organization_id", null).eq("food_type", "generic"),
      supabase.from("food").select("*", { count: "exact", head: true }).is("organization_id", null).eq("food_type", "branded"),
      supabase.from("food").select("*", { count: "exact", head: true }).is("organization_id", null).eq("food_type", "recipe"),
      supabase.from("food").select("*", { count: "exact", head: true }).is("organization_id", null).eq("is_active", true),
      supabase.from("food").select("*", { count: "exact", head: true }).is("organization_id", null).eq("is_active", false),
    ]);

  const indicators = [
    ["Total", total ?? 0],
    ["Genéricos", generic ?? 0],
    ["De marca", branded ?? 0],
    ["Recetas", recipes ?? 0],
    ["Activos", active ?? 0],
    ["Inactivos", inactive ?? 0],
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#9A6A47]">Catálogo global</p>
          <h2 className="mt-2 text-3xl font-bold text-[#1E4D3B]">Alimentos</h2>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/foods/categories" className="rounded-full border border-[#1E4D3B]/20 px-5 py-3 text-sm font-bold text-[#1E4D3B]">
            Categorías y marcas
          </Link>
          <Link href="/admin/foods/new" className="rounded-full bg-[#1E4D3B] px-5 py-3 text-sm font-bold text-white">
            Crear alimento
          </Link>
        </div>
      </div>

      <section className="grid gap-3 sm:grid-cols-3 xl:grid-cols-6">
        {indicators.map(([label, value]) => (
          <article key={label} className="rounded-2xl border border-[#1E4D3B]/10 bg-white p-4 shadow-sm">
            <p className="text-xs font-semibold text-[#1F2A24]/55">{label}</p>
            <p className="mt-2 text-3xl font-bold text-[#1E4D3B]">{value}</p>
          </article>
        ))}
      </section>

      <section className="rounded-2xl border border-[#1E4D3B]/10 bg-white p-4 shadow-sm">
        <form method="get" className="grid gap-3 md:grid-cols-[1fr_10rem_10rem_auto]">
          <input name="q" defaultValue={search} placeholder="Buscar por nombre" className="rounded-xl border border-black/10 px-4 py-2.5 text-sm" />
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
          <button className="rounded-xl bg-[#E6F1F2] px-5 py-2.5 text-sm font-bold text-[#1E4D3B]">Filtrar</button>
        </form>

        <div className="mt-5 overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="border-b border-[#1E4D3B]/10 text-xs uppercase tracking-wide text-[#1F2A24]/45">
              <tr><th className="py-3">Alimento</th><th>Tipo</th><th>Unidad</th><th>Calorías</th><th>Proteína</th><th>Estado</th><th>Acciones</th></tr>
            </thead>
            <tbody>
              {(foods as Array<Record<string, unknown>>).map((food) => (
                <tr key={String(food.id)} className="border-b border-[#1E4D3B]/7 last:border-0">
                  <td className="py-4 font-bold text-[#1E4D3B]">{String(food.name)}</td>
                  <td>{String(food.food_type)}</td>
                  <td>{String(food.base_unit)}</td>
                  <td>{String(food.calories)}</td>
                  <td>{String(food.protein)}</td>
                  <td>
                    <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${food.is_active ? "bg-emerald-50 text-emerald-800" : "bg-stone-100 text-stone-600"}`}>
                      {food.is_active ? "Activo" : "Inactivo"}
                    </span>
                  </td>
                  <td>
                    <div className="flex gap-2">
                      <Link href={`/admin/foods/${String(food.id)}/edit`} className="font-bold text-[#1E4D3B] underline">Editar</Link>
                      {food.food_type === "recipe" && (
                        <Link href={`/admin/foods/${String(food.id)}/recipe`} className="font-bold text-[#1E4D3B] underline">Receta</Link>
                      )}
                      <form action={toggleFood}>
                        <input type="hidden" name="scope" value="global" />
                        <input type="hidden" name="id" value={String(food.id)} />
                        <input type="hidden" name="is_active" value={String(Boolean(food.is_active))} />
                        <button className="font-bold text-[#9A6A47]">{food.is_active ? "Desactivar" : "Reactivar"}</button>
                      </form>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {foods.length === 0 && <p className="py-10 text-center text-sm text-[#1F2A24]/50">No hay alimentos que coincidan con los filtros.</p>}
        </div>

        {pageCount > 1 && (
          <div className="mt-5 flex justify-end gap-2">
            {page > 1 && <Link href={`/admin/foods?page=${page - 1}`} className="rounded-xl border border-black/10 px-4 py-2 text-sm">Anterior</Link>}
            <span className="px-2 py-2 text-sm">Página {page} de {pageCount}</span>
            {page < pageCount && <Link href={`/admin/foods?page=${page + 1}`} className="rounded-xl border border-black/10 px-4 py-2 text-sm">Siguiente</Link>}
          </div>
        )}
      </section>
    </div>
  );
}
