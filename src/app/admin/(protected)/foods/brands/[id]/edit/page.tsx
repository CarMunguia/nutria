import { redirect } from "next/navigation";
import { requirePlatformAdmin } from "@/features/admin/lib/authorization";
import { FoodBrandForm } from "@/features/foods/components/food-taxonomy-manager";

export const instant = false;

export default async function EditGlobalFoodBrandPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { supabase } = await requirePlatformAdmin();
  const { data: brand, error } = await supabase
    .from("food_brand")
    .select("id,organization_id,name,logo_url,is_active")
    .is("organization_id", null)
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`No se pudo cargar la marca: ${error.message}`);
  if (!brand) redirect("/admin/foods/brands");
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-3xl font-bold text-[#1E4D3B]">Editar marca global</h1>
      <FoodBrandForm scope="global" organizationId={null} brand={brand} />
    </div>
  );
}
