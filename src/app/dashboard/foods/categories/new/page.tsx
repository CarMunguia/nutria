import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/supabase/auth-user";
import { getOrganizationFoodContext } from "@/features/foods/lib/context";
import { FoodCategoryForm } from "@/features/foods/components/food-taxonomy-manager";
import { OrganizationWorkspaceShell } from "@/features/organizations/components/organization-workspace-shell";

export const instant = false;

export default async function NewOrganizationFoodCategoryPage() {
  const { supabase, user } = await getCurrentUser();
  if (!user) redirect("/login");
  const context = await getOrganizationFoodContext(supabase, user.id);
  if (!context.canManage) redirect("/dashboard/foods/categories");
  return (
    <OrganizationWorkspaceShell organization={context.organization} theme={context.theme} section="foods" title="Nueva categoría" description="Crea una categoría disponible solo para tu organización.">
      <div className="max-w-2xl"><FoodCategoryForm scope="organization" organizationId={context.organization.id} /></div>
    </OrganizationWorkspaceShell>
  );
}
