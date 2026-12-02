import Link from "next/link";
import {
  saveFoodBrand,
  saveFoodCategory,
  toggleFoodBrand,
  toggleFoodCategory,
  uploadFoodBrandLogo,
} from "@/features/foods/actions";
import type { FoodBrand, FoodCategory } from "@/features/foods/types";

type Props = {
  scope: "global" | "organization";
  organizationId: string | null;
  categories: FoodCategory[];
  brands: Array<FoodBrand & { logoDisplayUrl: string | null }>;
  canManage: boolean;
  basePath: string;
};

export function FoodTaxonomyManager({
  scope,
  organizationId,
  categories,
  brands,
  canManage,
  basePath,
}: Props) {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <section className="rounded-2xl border border-[#1E4D3B]/10 bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-[#1E4D3B]">Categorías</h2>
            <p className="mt-1 text-xs text-[#1F2A24]/50">Disponibles para este catálogo</p>
          </div>
          {canManage && (
            <Link href={`${basePath}/categories/new`} className="rounded-full bg-[#1E4D3B] px-4 py-2 text-sm font-bold text-white">
              Nueva
            </Link>
          )}
        </div>
        <div className="mt-5 space-y-2">
          {categories.map((category) => {
            const own = category.organization_id === organizationId;
            return (
              <div key={category.id} className="flex items-center justify-between gap-3 rounded-xl bg-[#F6F1E7]/60 px-3 py-3">
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold">{category.name}</span>
                  <span className="block text-xs text-[#1F2A24]/45">{own || scope === "global" ? (scope === "global" ? "Nutria" : "Mi organización") : "Nutria"} · {category.is_active ? "Activa" : "Inactiva"}</span>
                </span>
                {canManage && own && (
                  <span className="flex shrink-0 gap-3 text-xs font-bold">
                    <Link href={`${basePath}/categories/${category.id}/edit`} className="text-[#1E4D3B] underline">Editar</Link>
                    <form action={toggleFoodCategory}>
                      <input type="hidden" name="scope" value={scope} />
                      <input type="hidden" name="organization_id" value={organizationId ?? ""} />
                      <input type="hidden" name="id" value={category.id} />
                      <input type="hidden" name="is_active" value={String(category.is_active)} />
                      <button className="text-[#9A6A47]">{category.is_active ? "Desactivar" : "Reactivar"}</button>
                    </form>
                  </span>
                )}
              </div>
            );
          })}
          {categories.length === 0 && <p className="py-6 text-center text-sm text-[#1F2A24]/50">No hay categorías disponibles.</p>}
        </div>
      </section>

      <section className="rounded-2xl border border-[#1E4D3B]/10 bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-[#1E4D3B]">Marcas</h2>
            <p className="mt-1 text-xs text-[#1F2A24]/50">Disponibles para este catálogo</p>
          </div>
          {canManage && (
            <Link href={`${basePath}/brands/new`} className="rounded-full bg-[#1E4D3B] px-4 py-2 text-sm font-bold text-white">
              Nueva
            </Link>
          )}
        </div>
        <div className="mt-5 space-y-2">
          {brands.map((brand) => {
            const own = brand.organization_id === organizationId;
            return (
              <div key={brand.id} className="flex items-center justify-between gap-3 rounded-xl bg-[#F6F1E7]/60 px-3 py-3">
                <span className="flex min-w-0 items-center gap-3">
                  {brand.logoDisplayUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={brand.logoDisplayUrl} alt="" className="h-9 w-9 rounded-lg bg-white object-contain p-1" />
                  ) : <span className="h-9 w-9 rounded-lg bg-white" />}
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold">{brand.name}</span>
                    <span className="block text-xs text-[#1F2A24]/45">{own || scope === "global" ? (scope === "global" ? "Nutria" : "Mi organización") : "Nutria"} · {brand.is_active ? "Activa" : "Inactiva"}</span>
                  </span>
                </span>
                {canManage && own && (
                  <span className="flex shrink-0 gap-3 text-xs font-bold">
                    <Link href={`${basePath}/brands/${brand.id}/edit`} className="text-[#1E4D3B] underline">Editar</Link>
                    <form action={toggleFoodBrand}>
                      <input type="hidden" name="scope" value={scope} />
                      <input type="hidden" name="organization_id" value={organizationId ?? ""} />
                      <input type="hidden" name="id" value={brand.id} />
                      <input type="hidden" name="is_active" value={String(brand.is_active)} />
                      <button className="text-[#9A6A47]">{brand.is_active ? "Desactivar" : "Reactivar"}</button>
                    </form>
                  </span>
                )}
              </div>
            );
          })}
          {brands.length === 0 && <p className="py-6 text-center text-sm text-[#1F2A24]/50">No hay marcas disponibles.</p>}
        </div>
        {canManage && (
          <form action={uploadFoodBrandLogo} className="mt-5 grid gap-2 rounded-xl border border-dashed border-[#1E4D3B]/20 p-3 sm:grid-cols-[1fr_auto]">
            <input type="hidden" name="scope" value={scope} />
            <input type="hidden" name="organization_id" value={organizationId ?? ""} />
            <select name="brand_id" required className="rounded-lg border border-black/10 bg-white px-3 py-2 text-sm">
              <option value="">Selecciona una marca para cargar logo</option>
              {brands.filter((brand) => brand.organization_id === organizationId).map((brand) => (
                <option key={brand.id} value={brand.id}>{brand.name}</option>
              ))}
            </select>
            <input type="file" name="file" accept="image/jpeg,image/png,image/webp" required className="max-w-full text-xs" />
            <button className="rounded-lg bg-[#E6F1F2] px-3 py-2 text-sm font-bold text-[#1E4D3B] sm:col-span-2">Subir o reemplazar logotipo</button>
          </form>
        )}
      </section>
    </div>
  );
}

export function FoodCategoryForm({
  scope,
  organizationId,
  category,
}: {
  scope: "global" | "organization";
  organizationId: string | null;
  category?: FoodCategory;
}) {
  return (
    <form action={saveFoodCategory} className="space-y-4 rounded-2xl border border-[#1E4D3B]/10 bg-white p-5">
      <input type="hidden" name="scope" value={scope} />
      <input type="hidden" name="organization_id" value={organizationId ?? ""} />
      <input type="hidden" name="id" value={category?.id ?? ""} />
      <label className="block text-sm font-semibold">
        Nombre
        <input name="name" required maxLength={100} defaultValue={category?.name ?? ""} className="mt-2 w-full rounded-xl border border-black/10 px-4 py-3 font-normal" />
      </label>
      <label className="block text-sm font-semibold">
        Descripción
        <textarea name="description" rows={3} defaultValue={category?.description ?? ""} className="mt-2 w-full rounded-xl border border-black/10 px-4 py-3 font-normal" />
      </label>
      <label className="flex items-center gap-2 text-sm font-semibold">
        <input type="checkbox" name="is_active" defaultChecked={category?.is_active ?? true} />
        Categoría activa
      </label>
      <button className="rounded-full bg-[#1E4D3B] px-5 py-3 text-sm font-bold text-white">Guardar categoría</button>
    </form>
  );
}

export function FoodBrandForm({
  scope,
  organizationId,
  brand,
}: {
  scope: "global" | "organization";
  organizationId: string | null;
  brand?: FoodBrand;
}) {
  return (
    <form action={saveFoodBrand} className="space-y-4 rounded-2xl border border-[#1E4D3B]/10 bg-white p-5">
      <input type="hidden" name="scope" value={scope} />
      <input type="hidden" name="organization_id" value={organizationId ?? ""} />
      <input type="hidden" name="id" value={brand?.id ?? ""} />
      <label className="block text-sm font-semibold">
        Nombre
        <input name="name" required maxLength={150} defaultValue={brand?.name ?? ""} className="mt-2 w-full rounded-xl border border-black/10 px-4 py-3 font-normal" />
      </label>
      <p className="rounded-xl bg-[#F6F1E7] px-4 py-3 text-sm text-[#1F2A24]/60">
        El logotipo se carga desde la administración de marcas para conservarlo en el bucket de este catálogo.
      </p>
      <label className="flex items-center gap-2 text-sm font-semibold">
        <input type="checkbox" name="is_active" defaultChecked={brand?.is_active ?? true} />
        Marca activa
      </label>
      <button className="rounded-full bg-[#1E4D3B] px-5 py-3 text-sm font-bold text-white">Guardar marca</button>
    </form>
  );
}
