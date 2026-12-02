import { FoodCategoryForm } from "@/features/foods/components/food-taxonomy-manager";
import { requirePlatformAdmin } from "@/features/admin/lib/authorization";

export const instant = false;

export default async function NewGlobalFoodCategoryPage() {
  await requirePlatformAdmin();
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-3xl font-bold text-[#1E4D3B]">Nueva categoría global</h1>
      <FoodCategoryForm scope="global" organizationId={null} />
    </div>
  );
}
