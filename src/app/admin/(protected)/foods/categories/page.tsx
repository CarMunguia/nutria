import Link from "next/link";
import { requirePlatformAdmin } from "@/features/admin/lib/authorization";
import { FoodTaxonomyManager } from "@/features/foods/components/food-taxonomy-manager";
import { getFoodBrandDisplayUrl } from "@/features/foods/queries";

export const instant = false;

export default async function AdminFoodCategoriesPage() {
  const { supabase } = await requirePlatformAdmin();
  const [categoriesResult, brandsResult] = await Promise.all([
    supabase
      .from("food_category")
      .select("id,organization_id,name,description,is_active")
      .is("organization_id", null)
      .order("name"),
    supabase
      .from("food_brand")
      .select("id,organization_id,name,logo_url,is_active")
      .is("organization_id", null)
      .order("name"),
  ]);
  if (categoriesResult.error) throw new Error(`No se pudieron cargar categorías: ${categoriesResult.error.message}`);
  if (brandsResult.error) throw new Error(`No se pudieron cargar marcas: ${brandsResult.error.message}`);
  const brands = await Promise.all(
    (brandsResult.data ?? []).map(async (brand) => ({
      ...brand,
      logoDisplayUrl: await getFoodBrandDisplayUrl(supabase, null, brand.logo_url),
    }))
  );
  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#9A6A47]">Catálogo global</p>
          <h1 className="mt-2 text-3xl font-bold text-[#1E4D3B]">Categorías y marcas</h1>
        </div>
        <Link href="/admin/foods" className="rounded-full border border-[#1E4D3B]/20 px-4 py-2 text-sm font-bold text-[#1E4D3B]">
          Volver a alimentos
        </Link>
      </header>
      <FoodTaxonomyManager
        scope="global"
        organizationId={null}
        categories={categoriesResult.data ?? []}
        brands={brands}
        canManage
        basePath="/admin/foods"
      />
    </div>
  );
}
