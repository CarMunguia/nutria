import {
  deleteFoodMedia,
  deleteFoodPortion,
  reorderFoodMedia,
  saveFoodPortion,
  setFoodMediaPrimary,
  uploadFoodMedia,
} from "@/features/foods/actions";
import type { BaseUnit, FoodPortion } from "@/features/foods/types";

type FoodMedia = {
  id: string;
  storage_path: string;
  is_primary: boolean;
  display_order: number;
  display_url: string;
};

export function FoodDetailsManager({
  scope,
  organizationId,
  foodId,
  baseUnit,
  portions,
  media,
}: {
  scope: "global" | "organization";
  organizationId: string | null;
  foodId: string;
  baseUnit: BaseUnit;
  portions: FoodPortion[];
  media: FoodMedia[];
}) {
  return (
    <div className="mt-7 grid gap-6 xl:grid-cols-2">
      <section className="rounded-2xl border border-[#1E4D3B]/10 bg-white p-5 shadow-sm">
        <h2 className="text-xl font-bold text-[#1E4D3B]">Porciones y equivalencias</h2>
        <p className="mt-1 text-sm text-[#1F2A24]/55">Las cantidades deben usar la unidad base del alimento ({baseUnit}).</p>
        <form action={saveFoodPortion} className="mt-4 grid gap-3 sm:grid-cols-[1fr_8rem_auto]">
          <input type="hidden" name="scope" value={scope} />
          <input type="hidden" name="organization_id" value={organizationId ?? ""} />
          <input type="hidden" name="food_id" value={foodId} />
          <input name="display_name" required maxLength={100} placeholder="Ej. 1 pieza" className="rounded-xl border border-black/10 px-3 py-2.5 text-sm" />
          <span className="flex items-center gap-2">
            <input name="equivalent_quantity" type="number" min="0.01" step="0.01" required placeholder="Cantidad" className="w-full min-w-0 rounded-xl border border-black/10 px-3 py-2.5 text-sm" />
            <input type="hidden" name="equivalent_unit" value={baseUnit} />
            <span className="text-sm font-bold text-[#1F2A24]/55">{baseUnit}</span>
          </span>
          <span className="flex items-center gap-3 sm:col-span-3">
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="is_default" /> Predeterminada</label>
            <button className="ml-auto rounded-xl bg-[#E6F1F2] px-4 py-2.5 text-sm font-bold text-[#1E4D3B]">Agregar porción</button>
          </span>
        </form>

        <div className="mt-5 space-y-3">
          {portions.map((portion) => (
            <div key={portion.id} className="rounded-xl border border-black/5 p-3">
              <form action={saveFoodPortion} className="grid gap-2 sm:grid-cols-[1fr_7rem_auto_auto]">
                <input type="hidden" name="scope" value={scope} />
                <input type="hidden" name="organization_id" value={organizationId ?? ""} />
                <input type="hidden" name="food_id" value={foodId} />
                <input type="hidden" name="id" value={portion.id} />
                <input name="display_name" required maxLength={100} defaultValue={portion.display_name} className="rounded-lg border border-black/10 px-3 py-2 text-sm" />
                <span className="flex items-center gap-2">
                  <input name="equivalent_quantity" type="number" min="0.01" step="0.01" required defaultValue={portion.equivalent_quantity} className="w-full rounded-lg border border-black/10 px-3 py-2 text-sm" />
                  <span className="text-xs font-bold">{baseUnit}</span>
                </span>
                <input type="hidden" name="equivalent_unit" value={baseUnit} />
                <label className="flex items-center gap-1 text-xs"><input type="checkbox" name="is_default" defaultChecked={portion.is_default} /> Predeterminada</label>
                <button className="rounded-lg border border-[#1E4D3B]/15 px-3 py-2 text-xs font-bold text-[#1E4D3B] sm:col-span-4 sm:justify-self-end">Guardar cambios</button>
              </form>
              <form action={deleteFoodPortion} className="mt-2 text-right">
                <input type="hidden" name="scope" value={scope} />
                <input type="hidden" name="organization_id" value={organizationId ?? ""} />
                <input type="hidden" name="food_id" value={foodId} />
                <input type="hidden" name="id" value={portion.id} />
                <button className="text-xs font-bold text-red-700">Eliminar</button>
              </form>
            </div>
          ))}
          {portions.length === 0 && <p className="py-5 text-center text-sm text-[#1F2A24]/45">Aún no hay porciones registradas.</p>}
        </div>
      </section>

      <section className="rounded-2xl border border-[#1E4D3B]/10 bg-white p-5 shadow-sm">
        <h2 className="text-xl font-bold text-[#1E4D3B]">Imágenes del alimento</h2>
        <form action={uploadFoodMedia} encType="multipart/form-data" className="mt-4 grid gap-3 rounded-xl border border-dashed border-[#1E4D3B]/20 p-4">
          <input type="hidden" name="scope" value={scope} />
          <input type="hidden" name="organization_id" value={organizationId ?? ""} />
          <input type="hidden" name="food_id" value={foodId} />
          <input type="file" name="file" required accept="image/jpeg,image/png,image/webp" className="text-sm" />
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="is_primary" /> Establecer como imagen principal</label>
          <button className="rounded-xl bg-[#E6F1F2] px-4 py-2.5 text-sm font-bold text-[#1E4D3B]">Subir imagen</button>
        </form>
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {media.map((image) => (
            <article key={image.id} className="overflow-hidden rounded-xl border border-black/5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={image.display_url} alt="" className="h-40 w-full bg-[#F6F1E7] object-contain" />
              <div className="space-y-2 p-3">
                <p className="text-xs font-bold text-[#1E4D3B]">{image.is_primary ? "Imagen principal" : `Orden ${image.display_order}`}</p>
                <form action={reorderFoodMedia} className="flex items-center gap-2">
                  <input type="hidden" name="scope" value={scope} />
                  <input type="hidden" name="organization_id" value={organizationId ?? ""} />
                  <input type="hidden" name="food_id" value={foodId} />
                  <input type="hidden" name="id" value={image.id} />
                  <label className="flex items-center gap-2 text-xs">
                    Orden
                    <input name="display_order" type="number" min="0" step="1" defaultValue={image.display_order} className="w-16 rounded-lg border border-black/10 px-2 py-1" />
                  </label>
                  <button className="ml-auto text-xs font-bold text-[#1E4D3B]">Guardar</button>
                </form>
                <div className="flex justify-between gap-2">
                  {!image.is_primary && (
                    <form action={setFoodMediaPrimary}>
                      <input type="hidden" name="scope" value={scope} />
                      <input type="hidden" name="organization_id" value={organizationId ?? ""} />
                      <input type="hidden" name="food_id" value={foodId} />
                      <input type="hidden" name="id" value={image.id} />
                      <button className="text-xs font-bold text-[#1E4D3B]">Hacer principal</button>
                    </form>
                  )}
                  <form action={deleteFoodMedia}>
                    <input type="hidden" name="scope" value={scope} />
                    <input type="hidden" name="organization_id" value={organizationId ?? ""} />
                    <input type="hidden" name="food_id" value={foodId} />
                    <input type="hidden" name="id" value={image.id} />
                    <button className="text-xs font-bold text-red-700">Eliminar</button>
                  </form>
                </div>
              </div>
            </article>
          ))}
          {media.length === 0 && <p className="py-5 text-center text-sm text-[#1F2A24]/45 sm:col-span-2">Aún no hay imágenes registradas.</p>}
        </div>
      </section>
    </div>
  );
}
