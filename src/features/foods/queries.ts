import type { createClient } from "@/lib/supabase/server";

type SupabaseClient = Awaited<ReturnType<typeof createClient>>;

export async function getFoodCatalogData(
  supabase: SupabaseClient,
  scope: "global" | "organization",
  organizationId: string | null,
  options: { page: number; search: string; type: string; status: string; origin?: "global" | "organization" | "all" }
) {
  const pageSize = 20;
  const from = (options.page - 1) * pageSize;
  let query = supabase
    .from("food")
    .select(
      "id,organization_id,category_id,brand_id,food_type,name,description,base_unit,calories,protein,carbohydrates,fats,fiber,sugar,sodium,is_active,created_at,updated_at",
      { count: "exact" }
    )
    .order("created_at", { ascending: false })
    .range(from, from + pageSize - 1);

  if (scope === "global") {
    query = query.is("organization_id", null);
  } else if (organizationId) {
    if (options.origin === "global") {
      query = query.is("organization_id", null);
    } else if (options.origin === "organization") {
      query = query.eq("organization_id", organizationId);
    } else {
      query = query.or(`organization_id.is.null,organization_id.eq.${organizationId}`);
    }
  }
  if (options.search) query = query.ilike("name", `%${options.search}%`);
  if (options.type !== "all") query = query.eq("food_type", options.type);
  if (options.status === "active") query = query.eq("is_active", true);
  if (options.status === "inactive") query = query.eq("is_active", false);

  const { data, count, error } = await query;
  if (error) throw new Error(`No se pudo cargar el catálogo: ${error.message}`);
  return {
    foods: data ?? [],
    pageCount: Math.max(1, Math.ceil((count ?? 0) / pageSize)),
  };
}

export async function getFoodFormOptions(
  supabase: SupabaseClient,
  organizationId: string | null
) {
  let categories = supabase
    .from("food_category")
    .select("id,organization_id,name,description,is_active")
    .eq("is_active", true)
    .order("name");
  let brands = supabase
    .from("food_brand")
    .select("id,organization_id,name,logo_url,is_active")
    .eq("is_active", true)
    .order("name");

  if (organizationId) {
    categories = categories.or(`organization_id.is.null,organization_id.eq.${organizationId}`);
    brands = brands.or(`organization_id.is.null,organization_id.eq.${organizationId}`);
  } else {
    categories = categories.is("organization_id", null);
    brands = brands.is("organization_id", null);
  }

  const [categoryResult, brandResult] = await Promise.all([categories, brands]);
  if (categoryResult.error) throw new Error(categoryResult.error.message);
  if (brandResult.error) throw new Error(brandResult.error.message);
  return { categories: categoryResult.data ?? [], brands: brandResult.data ?? [] };
}

export async function getFoodBrandDisplayUrl(
  supabase: SupabaseClient,
  organizationId: string | null,
  logoPath: string | null
): Promise<string | null> {
  if (!logoPath) return null;
  if (!organizationId) {
    if (!logoPath.startsWith("brands/")) {
      throw new Error("La ruta del logotipo global no pertenece al bucket food-global.");
    }
    return supabase.storage.from("food-global").getPublicUrl(logoPath).data.publicUrl;
  }
  if (!logoPath.startsWith(`${organizationId}/brands/`)) {
    throw new Error("La ruta del logotipo no pertenece a la organización activa.");
  }
  const { data, error } = await supabase.storage
    .from("food-organizations")
    .createSignedUrl(logoPath, 60 * 60);
  if (error) throw new Error(`No se pudo generar la vista privada del logotipo: ${error.message}`);
  return data.signedUrl;
}

export async function getFoodMediaDisplayUrl(
  supabase: SupabaseClient,
  organizationId: string | null,
  storagePath: string
): Promise<string> {
  if (!organizationId) {
    if (!storagePath.startsWith("foods/")) {
      throw new Error("La ruta de la imagen global no pertenece al bucket food-global.");
    }
    return supabase.storage.from("food-global").getPublicUrl(storagePath).data.publicUrl;
  }
  if (!storagePath.startsWith(`${organizationId}/foods/`)) {
    throw new Error("La ruta de la imagen no pertenece a la organización activa.");
  }
  const { data, error } = await supabase.storage
    .from("food-organizations")
    .createSignedUrl(storagePath, 60 * 60);
  if (error) throw new Error(`No se pudo generar la vista firmada de la imagen: ${error.message}`);
  return data.signedUrl;
}

export async function getFoodManagementData(
  supabase: SupabaseClient,
  organizationId: string | null,
  foodId: string
) {
  const [portionsResult, mediaResult] = await Promise.all([
    supabase
      .from("food_portion")
      .select("id,food_id,display_name,equivalent_quantity,equivalent_unit,is_default")
      .eq("food_id", foodId)
      .order("is_default", { ascending: false })
      .order("display_name"),
    supabase
      .from("food_media")
      .select("id,storage_path,is_primary,display_order")
      .eq("food_id", foodId)
      .order("display_order")
      .order("created_at"),
  ]);
  if (portionsResult.error) throw new Error(`No se pudieron cargar las porciones: ${portionsResult.error.message}`);
  if (mediaResult.error) throw new Error(`No se pudieron cargar las imágenes: ${mediaResult.error.message}`);
  const media = await Promise.all(
    (mediaResult.data ?? []).map(async (item) => ({
      ...item,
      display_url: await getFoodMediaDisplayUrl(supabase, organizationId, item.storage_path),
    }))
  );
  return { portions: portionsResult.data ?? [], media };
}
