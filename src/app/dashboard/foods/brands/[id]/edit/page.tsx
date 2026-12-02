import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/supabase/auth-user";
import { getOrganizationFoodContext } from "@/features/foods/lib/context";
import { FoodBrandForm } from "@/features/foods/components/food-taxonomy-manager";
import { OrganizationWorkspaceShell } from "@/features/organizations/components/organization-workspace-shell";

export const instant = false;

export default async function EditOrganizationFoodBrandPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, user } = await getCurrentUser();
  if (!user) redirect("/login");
  const context = await getOrganizationFoodContext(supabase, user.id);
  if (!context.canManage) redirect("/dashboard/foods/categories");
  const { data: brand, error } = await supabase
    .from("food_brand")
    .select("id,organization_id,name,logo_url,is_active")
    .eq("organization_id", context.organization.id)
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`No se pudo cargar la marca: ${error.message}`);
  if (!brand) redirect("/dashboard/foods/categories");
  return (
    <OrganizationWorkspaceShell organization={context.organization} theme={context.theme} section="foods" title="Editar marca" description="Edita una marca propia de tu organización.">
      <div className="max-w-2xl"><FoodBrandForm scope="organization" organizationId={context.organization.id} brand={brand} /></div>
    </OrganizationWorkspaceShell>
  );
}
