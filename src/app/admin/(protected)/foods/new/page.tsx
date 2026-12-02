import { requirePlatformAdmin } from "@/features/admin/lib/authorization";
import { getFoodFormOptions } from "@/features/foods/queries";
import { FoodForm } from "@/features/foods/components/food-form";

export const instant = false;

export default async function NewGlobalFoodPage() {
  const { supabase } = await requirePlatformAdmin();
  const options = await getFoodFormOptions(supabase, null);
  return (
    <div className="mx-auto max-w-5xl">
      <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#9A6A47]">Catálogo global</p>
      <h2 className="mt-2 text-3xl font-bold text-[#1E4D3B]">Crear alimento</h2>
      <div className="mt-6">
        <FoodForm scope="global" organizationId={null} categories={options.categories} brands={options.brands} />
      </div>
    </div>
  );
}
