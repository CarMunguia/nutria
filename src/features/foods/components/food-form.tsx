"use client";

import { useFormStatus } from "react-dom";
import { saveFood } from "@/features/foods/actions";
import type { FoodCategory, FoodBrand } from "@/features/foods/types";

type Props = {
  scope: "global" | "organization";
  organizationId: string | null;
  categories: FoodCategory[];
  brands: FoodBrand[];
  food?: Record<string, unknown> | null;
};

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button disabled={pending} className="w-full rounded-full bg-[#1E4D3B] px-6 py-3.5 font-bold text-white disabled:opacity-60 sm:w-auto">
      {pending ? "Guardando..." : "Guardar alimento"}
    </button>
  );
}

export function FoodForm({ scope, organizationId, categories, brands, food }: Props) {
  const value = (key: string) => (food?.[key] as string | number | boolean | null) ?? "";

  return (
    <form action={saveFood} className="space-y-6">
      <input type="hidden" name="scope" value={scope} />
      <input type="hidden" name="organization_id" value={organizationId ?? ""} />
      <input type="hidden" name="id" value={food?.id ? String(food.id) : ""} />

      <section className="grid gap-4 rounded-2xl border border-black/5 bg-white p-5 sm:grid-cols-2">
        <label className="text-sm font-semibold">
          Tipo
          <select name="food_type" defaultValue={value("food_type") as string || "generic"} required className="mt-2 w-full rounded-xl border border-black/10 px-4 py-3 font-normal">
            <option value="generic">Genérico</option>
            <option value="branded">Producto de marca</option>
            <option value="recipe">Receta</option>
          </select>
        </label>
        <label className="text-sm font-semibold">
          Nombre
          <input name="name" defaultValue={value("name") as string} maxLength={200} required className="mt-2 w-full rounded-xl border border-black/10 px-4 py-3 font-normal" />
        </label>
        <label className="text-sm font-semibold sm:col-span-2">
          Descripción
          <textarea name="description" defaultValue={value("description") as string} rows={3} className="mt-2 w-full rounded-xl border border-black/10 px-4 py-3 font-normal" />
        </label>
        <label className="text-sm font-semibold">
          Categoría
          <select name="category_id" defaultValue={value("category_id") as string} className="mt-2 w-full rounded-xl border border-black/10 px-4 py-3 font-normal">
            <option value="">Sin categoría</option>
            {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
          </select>
        </label>
        <label className="text-sm font-semibold">
          Marca
          <select name="brand_id" defaultValue={value("brand_id") as string} className="mt-2 w-full rounded-xl border border-black/10 px-4 py-3 font-normal">
            <option value="">Sin marca</option>
            {brands.map((brand) => <option key={brand.id} value={brand.id}>{brand.name}</option>)}
          </select>
        </label>
        <label className="text-sm font-semibold">
          Unidad base
          <select name="base_unit" defaultValue={value("base_unit") as string || "g"} required className="mt-2 w-full rounded-xl border border-black/10 px-4 py-3 font-normal">
            <option value="g">Gramos (g)</option>
            <option value="ml">Mililitros (ml)</option>
          </select>
        </label>
        <label className="flex items-center gap-3 self-end pb-3 text-sm font-semibold">
          <input type="checkbox" name="is_active" defaultChecked={food ? Boolean(value("is_active")) : true} className="h-4 w-4" />
          Alimento activo
        </label>
      </section>

      <section className="rounded-2xl border border-black/5 bg-white p-5">
        <h2 className="font-bold text-[#1E4D3B]">Información nutricional</h2>
        <p className="mt-1 text-sm text-[#1F2A24]/55">Valores por cada 100 g o 100 ml, según la unidad base.</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ["calories", "Calorías"],
            ["protein", "Proteínas"],
            ["carbohydrates", "Carbohidratos"],
            ["fats", "Grasas"],
            ["fiber", "Fibra"],
            ["sugar", "Azúcares"],
            ["sodium", "Sodio"],
          ].map(([key, label]) => (
            <label key={key} className="text-sm font-semibold">
              {label}
              <input type="number" name={key} step="0.01" min="0" defaultValue={value(key) === "" ? "" : String(value(key))} required className="mt-2 w-full rounded-xl border border-black/10 px-4 py-3 font-normal" />
            </label>
          ))}
        </div>
      </section>

      <section className="grid gap-4 rounded-2xl border border-black/5 bg-white p-5 sm:grid-cols-2">
        <h2 className="font-bold text-[#1E4D3B] sm:col-span-2">Fuente de información</h2>
        <label className="text-sm font-semibold">
          Tipo
          <select name="source_type" defaultValue="" className="mt-2 w-full rounded-xl border border-black/10 px-4 py-3 font-normal">
            <option value="">No registrar</option>
            <option value="manufacturer_label">Etiqueta del fabricante</option>
            <option value="official_database">Base de datos oficial</option>
            <option value="laboratory_analysis">Análisis de laboratorio</option>
            <option value="recipe_calculation">Cálculo de receta</option>
            <option value="manual">Registro manual</option>
          </select>
        </label>
        <label className="text-sm font-semibold">
          Nombre o referencia
          <input name="source_name" maxLength={200} className="mt-2 w-full rounded-xl border border-black/10 px-4 py-3 font-normal" />
        </label>
        <label className="text-sm font-semibold sm:col-span-2">
          URL
          <input type="url" name="source_url" className="mt-2 w-full rounded-xl border border-black/10 px-4 py-3 font-normal" />
        </label>
        <label className="text-sm font-semibold sm:col-span-2">
          Notas
          <textarea name="source_notes" rows={2} className="mt-2 w-full rounded-xl border border-black/10 px-4 py-3 font-normal" />
        </label>
      </section>

      <SubmitButton />
    </form>
  );
}
