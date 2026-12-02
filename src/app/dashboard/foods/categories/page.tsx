import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/supabase/auth-user";
import { getOrganizationFoodContext } from "@/features/foods/lib/context";
import { getFoodBrandDisplayUrl } from "@/features/foods/queries";
import { FoodTaxonomyManager } from "@/features/foods/components/food-taxonomy-manager";
import { OrganizationWorkspaceShell } from "@/features/organizations/components/organization-workspace-shell";

export const instant = false;

export default async function OrganizationFoodCategoriesPage() {
  const { supabase, user } = await getCurrentUser();
  if (!user) redirect("/login");
  const context = await getOrganizationFoodContext(supabase, user.id);
  const [categoriesResult, brandsResult] = await Promise.all([
    supabase
      .from("food_category")
      .select("id,organization_id,name,description,is_active")
      .or(`organization_id.is.null,organization_id.eq.${context.organization.id}`)
      .order("name"),
    supabase
      .from("food_brand")
      .select("id,organization_id,name,logo_url,is_active")
      .or(`organization_id.is.null,organization_id.eq.${context.organization.id}`)
      .order("name"),
  ]);
  if (categoriesResult.error) throw new Error(`No se pudieron cargar categorías: ${categoriesResult.error.message}`);
  if (brandsResult.error) throw new Error(`No se pudieron cargar marcas: ${brandsResult.error.message}`);
  const brands = await Promise.all(
    (brandsResult.data ?? []).map(async (brand) => ({
      ...brand,
      logoDisplayUrl: await getFoodBrandDisplayUrl(supabase, brand.organization_id, brand.logo_url),
    }))
  );

  return (
    <OrganizationWorkspaceShell
      organization={context.organization}
      theme={context.theme}
      section="foods"
      title="Categorías y marcas"
      description="Los elementos de Nutria son de solo lectura; puedes administrar los que pertenecen a tu organización."
    >
      <div className="mb-5 flex justify-end">
        <Link href="/dashboard/foods" className="rounded-full border border-[#1E4D3B]/20 px-4 py-2 text-sm font-bold text-[#1E4D3B]">Volver a alimentos</Link>
      </div>
      <FoodTaxonomyManager
        scope="organization"
        organizationId={context.organization.id}
        categories={categoriesResult.data ?? []}
        brands={brands}
        canManage={context.canManage}
        basePath="/dashboard/foods"
      />
    </OrganizationWorkspaceShell>
  );
}
