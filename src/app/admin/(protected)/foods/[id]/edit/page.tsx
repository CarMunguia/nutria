import { redirect } from "next/navigation";
import { requirePlatformAdmin } from "@/features/admin/lib/authorization";
import { getFoodFormOptions } from "@/features/foods/queries";
import { getFoodManagementData } from "@/features/foods/queries";
import { FoodForm } from "@/features/foods/components/food-form";
import { FoodDetailsManager } from "@/features/foods/components/food-details-manager";

export const instant = false;

export default async function EditGlobalFoodPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await requirePlatformAdmin();
  const { data: food } = await supabase
    .from("food")
    .select("*")
    .is("organization_id", null)
    .eq("id", id)
    .maybeSingle();
  if (!food) redirect("/admin/foods");
  const options = await getFoodFormOptions(supabase, null);
  const management = await getFoodManagementData(supabase, null, id);
  return (
    <div className="mx-auto max-w-5xl">
      <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#9A6A47]">Catálogo global</p>
      <h2 className="mt-2 text-3xl font-bold text-[#1E4D3B]">Editar alimento</h2>
      <div className="mt-6">
        <FoodForm scope="global" organizationId={null} categories={options.categories} brands={options.brands} food={food} />
      </div>
      <FoodDetailsManager scope="global" organizationId={null} foodId={id} baseUnit={food.base_unit} {...management} />
    </div>
  );
}
