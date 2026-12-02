import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/supabase/auth-user";
import { getOrganizationFoodContext } from "@/features/foods/lib/context";
import { FoodCategoryForm } from "@/features/foods/components/food-taxonomy-manager";
import { OrganizationWorkspaceShell } from "@/features/organizations/components/organization-workspace-shell";

export const instant = false;

export default async function EditOrganizationFoodCategoryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, user } = await getCurrentUser();
  if (!user) redirect("/login");
  const context = await getOrganizationFoodContext(supabase, user.id);
  if (!context.canManage) redirect("/dashboard/foods/categories");
  const { data: category, error } = await supabase
    .from("food_category")
    .select("id,organization_id,name,description,is_active")
    .eq("organization_id", context.organization.id)
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`No se pudo cargar la categoría: ${error.message}`);
  if (!category) redirect("/dashboard/foods/categories");
  return (
    <OrganizationWorkspaceShell organization={context.organization} theme={context.theme} section="foods" title="Editar categoría" description="Edita una categoría propia de tu organización.">
      <div className="max-w-2xl"><FoodCategoryForm scope="organization" organizationId={context.organization.id} category={category} /></div>
    </OrganizationWorkspaceShell>
  );
}
