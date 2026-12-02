import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/supabase/auth-user";
import { getOrganizationFoodContext } from "@/features/foods/lib/context";
import { getFoodFormOptions } from "@/features/foods/queries";
import { FoodForm } from "@/features/foods/components/food-form";
import { OrganizationWorkspaceShell } from "@/features/organizations/components/organization-workspace-shell";

export const instant = false;

export default async function NewOrganizationFoodPage() {
  const { supabase, user } = await getCurrentUser();
  if (!user) redirect("/login");
  const context = await getOrganizationFoodContext(supabase, user.id);
  if (!context.canManage) redirect("/dashboard/foods");
  const options = await getFoodFormOptions(supabase, context.organization.id);
  return (
    <OrganizationWorkspaceShell
      organization={context.organization}
      theme={context.theme}
      section="foods"
      title="Crear alimento propio"
      description="Registra un alimento personalizado para tu organización."
    >
      <FoodForm
        scope="organization"
        organizationId={context.organization.id}
        categories={options.categories}
        brands={options.brands}
      />
    </OrganizationWorkspaceShell>
  );
}
