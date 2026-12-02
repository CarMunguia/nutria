import { requirePlatformAdmin } from "@/features/admin/lib/authorization";
import { FoodBrandForm } from "@/features/foods/components/food-taxonomy-manager";

export const instant = false;

export default async function NewGlobalFoodBrandPage() {
  await requirePlatformAdmin();
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-3xl font-bold text-[#1E4D3B]">Nueva marca global</h1>
      <FoodBrandForm scope="global" organizationId={null} />
    </div>
  );
}
