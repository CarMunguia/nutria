import { redirect } from "next/navigation";
import { requirePlatformAdmin } from "@/features/admin/lib/authorization";
import { FoodCategoryForm } from "@/features/foods/components/food-taxonomy-manager";

export const instant = false;

export default async function EditGlobalFoodCategoryPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { supabase } = await requirePlatformAdmin();
  const { data: category, error } = await supabase
    .from("food_category")
    .select("id,organization_id,name,description,is_active")
    .is("organization_id", null)
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`No se pudo cargar la categoría: ${error.message}`);
  if (!category) redirect("/admin/foods/categories");
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-3xl font-bold text-[#1E4D3B]">Editar categoría global</h1>
      <FoodCategoryForm scope="global" organizationId={null} category={category} />
    </div>
  );
}
