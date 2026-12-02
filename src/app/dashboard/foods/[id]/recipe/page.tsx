import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/supabase/auth-user";
import { getOrganizationFoodContext } from "@/features/foods/lib/context";
import { OrganizationWorkspaceShell } from "@/features/organizations/components/organization-workspace-shell";
import {
  deleteRecipeItem,
  recalculateRecipe,
  saveRecipeDetails,
  saveRecipeItem,
} from "@/features/foods/actions";

export const instant = false;

export default async function OrganizationRecipePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { supabase, user } = await getCurrentUser();
  if (!user) redirect("/login");
  const context = await getOrganizationFoodContext(supabase, user.id);
  if (!context.canManage) redirect("/dashboard/foods");
  const { data: recipe } = await supabase
    .from("food")
    .select("id,name,food_type,base_unit,calories,protein,carbohydrates,fats,fiber,sugar,sodium")
    .eq("id", id)
    .eq("organization_id", context.organization.id)
    .eq("food_type", "recipe")
    .maybeSingle();
  if (!recipe) redirect("/dashboard/foods");

  const [recipeResult, ingredientsResult] = await Promise.all([
    supabase.from("food_recipe").select("*").eq("food_id", id).maybeSingle(),
    supabase
      .from("food_recipe_item")
      .select("id,ingredient_food_id,quantity,unit,ingredient_name_snapshot,calories_snapshot,protein_snapshot,carbohydrates_snapshot,fats_snapshot,fiber_snapshot,sugar_snapshot,sodium_snapshot")
      .eq("recipe_food_id", id)
      .order("created_at"),
  ]);
  if (recipeResult.error) throw new Error(`No se pudo cargar el rendimiento: ${recipeResult.error.message}`);
  if (ingredientsResult.error) throw new Error(`No se pudieron cargar los ingredientes: ${ingredientsResult.error.message}`);

  const { data: availableIngredients, error: availableError } = await supabase
    .from("food")
    .select("id,name,base_unit")
    .eq("is_active", true)
    .or(`organization_id.is.null,organization_id.eq.${context.organization.id}`)
    .order("name");
  if (availableError) throw new Error(`No se pudieron cargar los ingredientes disponibles: ${availableError.message}`);

  const details = recipeResult.data;
  const items = ingredientsResult.data ?? [];

  return (
    <OrganizationWorkspaceShell
      organization={context.organization}
      theme={context.theme}
      section="foods"
      title={`Receta: ${recipe.name}`}
      description="Construye la preparación y conserva snapshots nutricionales para los ingredientes."
    >
      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <section className="space-y-6">
          <form action={saveRecipeDetails} className="grid gap-4 rounded-2xl border border-black/5 bg-white p-5 sm:grid-cols-2">
            <input type="hidden" name="scope" value="organization" />
            <input type="hidden" name="organization_id" value={context.organization.id} />
            <input type="hidden" name="food_id" value={id} />
            <label className="text-sm font-semibold">
              Rendimiento
              <input name="yield_quantity" type="number" min="0.01" step="0.01" required defaultValue={details?.yield_quantity ?? ""} className="mt-2 w-full rounded-xl border border-black/10 px-4 py-3" />
            </label>
            <label className="text-sm font-semibold">
              Unidad del rendimiento
              <select name="yield_unit" required defaultValue={details?.yield_unit ?? recipe.base_unit} className="mt-2 w-full rounded-xl border border-black/10 px-4 py-3">
                <option value="g">Gramos (g)</option>
                <option value="ml">Mililitros (ml)</option>
              </select>
            </label>
            <label className="text-sm font-semibold sm:col-span-2">
              Número de porciones
              <input name="servings" type="number" min="1" step="0.01" defaultValue={details?.servings ?? ""} className="mt-2 w-full rounded-xl border border-black/10 px-4 py-3" />
            </label>
            <label className="text-sm font-semibold sm:col-span-2">
              Instrucciones de preparación
              <textarea name="preparation" rows={5} defaultValue={details?.preparation ?? ""} className="mt-2 w-full rounded-xl border border-black/10 px-4 py-3" />
            </label>
            <button className="rounded-full bg-[#1E4D3B] px-5 py-3 text-sm font-bold text-white sm:w-fit">Guardar preparación</button>
          </form>

          <section className="rounded-2xl border border-black/5 bg-white p-5">
            <h3 className="font-bold" style={{ color: context.theme.primary_color }}>Ingredientes</h3>
            <form action={saveRecipeItem} className="mt-4 grid gap-3 sm:grid-cols-[1fr_8rem_7rem_auto]">
              <input type="hidden" name="scope" value="organization" />
              <input type="hidden" name="organization_id" value={context.organization.id} />
              <input type="hidden" name="recipe_food_id" value={id} />
              <select name="ingredient_food_id" required className="rounded-xl border border-black/10 px-3 py-2.5 text-sm">
                <option value="">Seleccionar ingrediente</option>
                {(availableIngredients ?? []).map((item) => (
                  <option key={item.id} value={item.id}>{item.name}</option>
                ))}
              </select>
              <input name="quantity" type="number" min="0.01" step="0.01" required placeholder="Cantidad" className="rounded-xl border border-black/10 px-3 py-2.5 text-sm" />
              <select name="unit" required className="rounded-xl border border-black/10 px-3 py-2.5 text-sm">
                <option value="g">g</option>
                <option value="ml">ml</option>
              </select>
              <button className="rounded-xl bg-[#E6F1F2] px-4 py-2.5 text-sm font-bold" style={{ color: context.theme.primary_color }}>Agregar</button>
            </form>
            <div className="mt-4 space-y-2">
              {items.map((item) => (
                <div key={item.id} className="rounded-xl border border-black/5 p-3">
                  <form action={saveRecipeItem} className="grid gap-2 sm:grid-cols-[1fr_7rem_5rem_auto]">
                    <input type="hidden" name="scope" value="organization" />
                    <input type="hidden" name="organization_id" value={context.organization.id} />
                    <input type="hidden" name="recipe_food_id" value={id} />
                    <input type="hidden" name="item_id" value={item.id} />
                    <select name="ingredient_food_id" required defaultValue={item.ingredient_food_id} className="rounded-lg border border-black/10 px-2 py-2 text-sm">
                      {(availableIngredients ?? []).map((ingredient) => (
                        <option key={ingredient.id} value={ingredient.id}>{ingredient.name}</option>
                      ))}
                    </select>
                    <input name="quantity" type="number" min="0.01" step="0.01" required defaultValue={item.quantity} className="rounded-lg border border-black/10 px-2 py-2 text-sm" />
                    <select name="unit" required defaultValue={item.unit} className="rounded-lg border border-black/10 px-2 py-2 text-sm">
                      <option value="g">g</option><option value="ml">ml</option>
                    </select>
                    <button className="rounded-lg border border-[#1E4D3B]/15 px-3 py-2 text-xs font-bold text-[#1E4D3B]">Guardar</button>
                  </form>
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[#1F2A24]/60">
                    <span>{item.ingredient_name_snapshot} · Valores del ingrediente por 100 {item.unit}</span>
                    <span>{Number(item.calories_snapshot).toFixed(2)} kcal · P {Number(item.protein_snapshot).toFixed(2)} g · C {Number(item.carbohydrates_snapshot).toFixed(2)} g · G {Number(item.fats_snapshot).toFixed(2)} g</span>
                  </div>
                  <form action={deleteRecipeItem} className="mt-2 text-right">
                    <input type="hidden" name="scope" value="organization" />
                    <input type="hidden" name="organization_id" value={context.organization.id} />
                    <input type="hidden" name="recipe_food_id" value={id} />
                    <input type="hidden" name="item_id" value={item.id} />
                    <button className="font-bold text-red-700">Quitar ingrediente</button>
                  </form>
                </div>
              ))}
            </div>
          </section>
        </section>

        <aside className="h-fit rounded-2xl border border-black/5 bg-white p-5 shadow-sm">
          <h3 className="font-bold" style={{ color: context.theme.primary_color }}>Resumen nutricional</h3>
          <p className="mt-2 text-xs text-[#1F2A24]/55">
            Valores actualmente guardados por cada 100 {recipe.base_unit}. Los cambios a ingredientes no los recalculan automáticamente.
          </p>
          <div className="mt-4 space-y-2 text-sm">
            {[
              ["Calorías", recipe.calories, "kcal"],
              ["Proteínas", recipe.protein, "g"],
              ["Carbohidratos", recipe.carbohydrates, "g"],
              ["Grasas", recipe.fats, "g"],
              ["Fibra", recipe.fiber, "g"],
              ["Azúcares", recipe.sugar, "g"],
              ["Sodio", recipe.sodium, ""],
            ].map(([label, value, unit]) => (
              <div key={label} className="flex justify-between border-b border-black/5 py-2">
                <span>{label}</span>
                <strong>{Number(value).toFixed(2)} {unit}</strong>
              </div>
            ))}
          </div>
          <p className="mt-5 text-sm font-semibold">Rendimiento total: {details?.yield_quantity ?? "Sin definir"} {details?.yield_unit ?? recipe.base_unit}</p>
          <form action={recalculateRecipe} className="mt-5">
            <input type="hidden" name="scope" value="organization" />
            <input type="hidden" name="organization_id" value={context.organization.id} />
            <input type="hidden" name="food_id" value={id} />
            <button className="w-full rounded-full border border-[#1E4D3B]/20 px-4 py-3 text-sm font-bold" style={{ color: context.theme.primary_color }}>
              Actualizar información nutricional
            </button>
          </form>
        </aside>
      </div>
    </OrganizationWorkspaceShell>
  );
}
