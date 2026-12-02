import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/supabase/auth-user";
import { getOrganizationFoodContext } from "@/features/foods/lib/context";
import { getFoodFormOptions } from "@/features/foods/queries";
import { getFoodManagementData } from "@/features/foods/queries";
import { FoodForm } from "@/features/foods/components/food-form";
import { FoodDetailsManager } from "@/features/foods/components/food-details-manager";
import { OrganizationWorkspaceShell } from "@/features/organizations/components/organization-workspace-shell";

export const instant = false;

export default async function EditOrganizationFoodPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { supabase, user } = await getCurrentUser();
  if (!user) redirect("/login");
  const context = await getOrganizationFoodContext(supabase, user.id);
  if (!context.canManage) redirect("/dashboard/foods");
  const { data: food } = await supabase
    .from("food")
    .select("*")
    .eq("organization_id", context.organization.id)
    .eq("id", id)
    .maybeSingle();
  if (!food) redirect("/dashboard/foods");
  const options = await getFoodFormOptions(supabase, context.organization.id);
  const management = await getFoodManagementData(supabase, context.organization.id, id);
  return (
    <OrganizationWorkspaceShell
      organization={context.organization}
      theme={context.theme}
      section="foods"
      title="Editar alimento propio"
      description="Actualiza únicamente los alimentos personalizados de tu organización."
    >
      <FoodForm
        scope="organization"
        organizationId={context.organization.id}
        categories={options.categories}
        brands={options.brands}
        food={food}
      />
      <FoodDetailsManager
        scope="organization"
        organizationId={context.organization.id}
        foodId={id}
        baseUnit={food.base_unit}
        {...management}
      />
    </OrganizationWorkspaceShell>
  );
}
