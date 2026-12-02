"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/supabase/auth-user";
import { getOrganizationFoodContext } from "@/features/foods/lib/context";

function text(formData: FormData, name: string) {
  return String(formData.get(name) ?? "").trim();
}

function number(formData: FormData, name: string) {
  const raw = text(formData, name);
  if (!raw) throw new Error(`El campo ${name} es obligatorio.`);
  const value = Number(raw);
  if (!Number.isFinite(value)) throw new Error(`El campo ${name} debe ser numérico.`);
  return value;
}

async function requireFoodWriteScope(formData: FormData) {
  const { supabase, user } = await getCurrentUser();
  if (!user) redirect("/login");
  const scope = text(formData, "scope");
  if (scope === "global") {
    const { data: isAdmin, error } = await supabase.rpc("is_platform_admin");
    if (error || !isAdmin) throw new Error("Solo un Super Administrador puede administrar el catálogo global.");
    return { supabase, organizationId: null };
  }

  if (scope !== "organization") throw new Error("El catálogo solicitado no es válido.");
  const context = await getOrganizationFoodContext(supabase, user.id);
  if (!context.canManage) throw new Error("Solo Owner o Admin pueden administrar el catálogo de la organización.");
  const requestedOrganizationId = text(formData, "organization_id");
  if (requestedOrganizationId && requestedOrganizationId !== context.organization.id) {
    throw new Error("La organización del formulario no coincide con tu organización activa.");
  }
  return { supabase, organizationId: context.organization.id };
}

export async function saveFood(formData: FormData) {
  const { supabase, organizationId } = await requireFoodWriteScope(formData);
  const id = text(formData, "id");
  const payload = {
    organization_id: organizationId,
    food_type: text(formData, "food_type"),
    name: text(formData, "name"),
    description: text(formData, "description") || null,
    category_id: text(formData, "category_id") || null,
    brand_id: text(formData, "brand_id") || null,
    base_unit: text(formData, "base_unit"),
    calories: number(formData, "calories"),
    protein: number(formData, "protein"),
    carbohydrates: number(formData, "carbohydrates"),
    fats: number(formData, "fats"),
    fiber: number(formData, "fiber"),
    sugar: number(formData, "sugar"),
    sodium: number(formData, "sodium"),
    is_active: formData.get("is_active") === "on",
  };

  if (!payload.name || !["generic", "branded", "recipe"].includes(payload.food_type)) {
    throw new Error("Completa el nombre y el tipo de alimento.");
  }
  if (!["g", "ml"].includes(payload.base_unit)) throw new Error("Selecciona una unidad base válida.");
  if (Object.entries(payload).some(([key, value]) =>
    ["calories", "protein", "carbohydrates", "fats", "fiber", "sugar", "sodium"].includes(key) &&
    (typeof value !== "number" || value < 0)
  )) throw new Error("Los valores nutricionales no pueden ser negativos.");

  let result;
  if (id) {
    let update = supabase.from("food").update(payload).eq("id", id);
    update = organizationId
      ? update.eq("organization_id", organizationId)
      : update.is("organization_id", null);
    result = await update.select("id").maybeSingle();
  } else {
    result = await supabase.from("food").insert(payload).select("id").single();
  }
  if (result.error) throw new Error(`No se pudo guardar el alimento: ${result.error.message}`);
  if (!result.data) throw new Error("El alimento no existe o no pertenece a este catálogo.");

  const foodId = result.data.id;
  const sourceType = text(formData, "source_type");
  if (sourceType) {
    if (!["manufacturer_label", "official_database", "laboratory_analysis", "recipe_calculation", "manual"].includes(sourceType)) {
      throw new Error("Selecciona una fuente nutricional válida.");
    }
    const sourcePayload = {
      food_id: foodId,
      source_type: sourceType,
      source_name: text(formData, "source_name") || null,
      source_url: text(formData, "source_url") || null,
      notes: text(formData, "source_notes") || null,
    };
    const { data: source, error: sourceLookupError } = await supabase
      .from("food_nutrient_source")
      .select("id")
      .eq("food_id", foodId)
      .maybeSingle();
    if (sourceLookupError) throw new Error(`No se pudo consultar la fuente nutricional: ${sourceLookupError.message}`);
    const sourceResult = source
      ? await supabase.from("food_nutrient_source").update(sourcePayload).eq("id", source.id)
      : await supabase.from("food_nutrient_source").insert(sourcePayload);
    if (sourceResult.error) throw new Error(`No se pudo guardar la fuente nutricional: ${sourceResult.error.message}`);
  } else if (id) {
    const { error: deleteSourceError } = await supabase
      .from("food_nutrient_source")
      .delete()
      .eq("food_id", foodId);
    if (deleteSourceError) throw new Error(`No se pudo quitar la fuente nutricional: ${deleteSourceError.message}`);
  }

  revalidatePath("/admin/foods");
  revalidatePath("/dashboard/foods");
  redirect(`${organizationId ? "/dashboard/foods" : "/admin/foods"}/${foodId}/${payload.food_type === "recipe" ? "recipe" : "edit"}?saved=1`);
}

export async function toggleFood(formData: FormData) {
  const { supabase, organizationId } = await requireFoodWriteScope(formData);
  const id = text(formData, "id");
  const active = text(formData, "is_active") === "true";
  let update = supabase.from("food").update({ is_active: !active }).eq("id", id);
  update = organizationId
    ? update.eq("organization_id", organizationId)
    : update.is("organization_id", null);
  const { data: updated, error } = await update.select("id").maybeSingle();
  if (error) throw new Error(`No se pudo cambiar el estado: ${error.message}`);
  if (!updated) throw new Error("El alimento no existe o no pertenece a este catálogo.");
  revalidatePath("/admin/foods");
  revalidatePath("/dashboard/foods");
  redirect(`${organizationId ? "/dashboard/foods" : "/admin/foods"}?saved=1`);
}

export async function saveFoodCategory(formData: FormData) {
  const { supabase, organizationId } = await requireFoodWriteScope(formData);
  const id = text(formData, "id");
  const payload = {
    organization_id: organizationId,
    name: text(formData, "name"),
    description: text(formData, "description") || null,
    is_active: formData.get("is_active") === "on",
  };
  if (!payload.name) throw new Error("El nombre de la categoría es obligatorio.");
  const result = id
    ? organizationId
      ? await supabase.from("food_category").update(payload).eq("id", id).eq("organization_id", organizationId).select("id").maybeSingle()
      : await supabase.from("food_category").update(payload).eq("id", id).is("organization_id", null).select("id").maybeSingle()
    : await supabase.from("food_category").insert(payload);
  if (result.error) throw new Error(`No se pudo guardar la categoría: ${result.error.message}`);
  if (id && !result.data) throw new Error("La categoría no existe o no pertenece a este catálogo.");
  revalidatePath("/admin/foods");
  revalidatePath("/dashboard/foods");
  redirect(`${organizationId ? "/dashboard/foods" : "/admin/foods"}/categories?saved=1`);
}

export async function toggleFoodCategory(formData: FormData) {
  const { supabase, organizationId } = await requireFoodWriteScope(formData);
  const id = text(formData, "id");
  const active = text(formData, "is_active") === "true";
  let update = supabase.from("food_category").update({ is_active: !active }).eq("id", id);
  update = organizationId
    ? update.eq("organization_id", organizationId)
    : update.is("organization_id", null);
  const { data: updated, error } = await update.select("id").maybeSingle();
  if (error) throw new Error(`No se pudo cambiar el estado de la categoría: ${error.message}`);
  if (!updated) throw new Error("La categoría no existe o no pertenece a este catálogo.");
  revalidatePath("/admin/foods/categories");
  revalidatePath("/dashboard/foods/categories");
  revalidatePath("/admin/foods");
  revalidatePath("/dashboard/foods");
  redirect(organizationId ? "/dashboard/foods/categories?saved=1" : "/admin/foods/categories?saved=1");
}

export async function saveFoodBrand(formData: FormData) {
  const { supabase, organizationId } = await requireFoodWriteScope(formData);
  const id = text(formData, "id");
  const payload: {
    organization_id: string | null;
    name: string;
    is_active: boolean;
    logo_url?: string | null;
  } = {
    organization_id: organizationId,
    name: text(formData, "name"),
    is_active: formData.get("is_active") === "on",
  };
  if (!id) payload.logo_url = null;
  if (!payload.name) throw new Error("El nombre de la marca es obligatorio.");
  const result = id
    ? organizationId
      ? await supabase.from("food_brand").update(payload).eq("id", id).eq("organization_id", organizationId).select("id").maybeSingle()
      : await supabase.from("food_brand").update(payload).eq("id", id).is("organization_id", null).select("id").maybeSingle()
    : await supabase.from("food_brand").insert(payload);
  if (result.error) throw new Error(`No se pudo guardar la marca: ${result.error.message}`);
  if (id && !result.data) throw new Error("La marca no existe o no pertenece a este catálogo.");
  revalidatePath("/admin/foods");
  revalidatePath("/dashboard/foods");
  redirect(`${organizationId ? "/dashboard/foods" : "/admin/foods"}/brands?saved=1`);
}

export async function toggleFoodBrand(formData: FormData) {
  const { supabase, organizationId } = await requireFoodWriteScope(formData);
  const id = text(formData, "id");
  const active = text(formData, "is_active") === "true";
  let update = supabase.from("food_brand").update({ is_active: !active }).eq("id", id);
  update = organizationId
    ? update.eq("organization_id", organizationId)
    : update.is("organization_id", null);
  const { data: updated, error } = await update.select("id").maybeSingle();
  if (error) throw new Error(`No se pudo cambiar el estado de la marca: ${error.message}`);
  if (!updated) throw new Error("La marca no existe o no pertenece a este catálogo.");
  revalidatePath("/admin/foods/brands");
  revalidatePath("/dashboard/foods/brands");
  revalidatePath("/admin/foods");
  revalidatePath("/dashboard/foods");
  redirect(organizationId ? "/dashboard/foods/brands?saved=1" : "/admin/foods/brands?saved=1");
}

export async function uploadFoodBrandLogo(formData: FormData) {
  const { supabase, organizationId } = await requireFoodWriteScope(formData);
  const brandId = text(formData, "brand_id");
  const file = formData.get("file");
  if (!brandId || !(file instanceof File) || file.size === 0) throw new Error("Selecciona un logotipo.");
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    throw new Error("El logotipo debe ser JPG, PNG o WebP.");
  }
  if (file.size > 5 * 1024 * 1024) throw new Error("El logotipo no puede superar 5 MB.");
  let brandQuery = supabase
    .from("food_brand")
    .select("id,logo_url")
    .eq("id", brandId);
  brandQuery = organizationId
    ? brandQuery.eq("organization_id", organizationId)
    : brandQuery.is("organization_id", null);
  const { data: brand, error: brandError } = await brandQuery.maybeSingle();
  if (brandError || !brand) throw new Error("La marca no existe o no pertenece a este catálogo.");

  const extension = file.type === "image/jpeg" ? "jpg" : file.type === "image/png" ? "png" : "webp";
  const bucket = organizationId ? "food-organizations" : "food-global";
  const path = organizationId
    ? `${organizationId}/brands/${brandId}/${crypto.randomUUID()}.${extension}`
    : `brands/${brandId}/${crypto.randomUUID()}.${extension}`;
  const { error: uploadError } = await supabase.storage.from(bucket).upload(path, file, {
    contentType: file.type,
    upsert: false,
  });
  if (uploadError) throw new Error(`No se pudo subir el logotipo: ${uploadError.message}`);
  let updateBrand = supabase
    .from("food_brand")
    .update({ logo_url: path })
    .eq("id", brandId);
  updateBrand = organizationId
    ? updateBrand.eq("organization_id", organizationId)
    : updateBrand.is("organization_id", null);
  const { error: updateError } = await updateBrand;
  if (updateError) {
    const { error: cleanupError } = await supabase.storage.from(bucket).remove([path]);
    if (cleanupError) {
      throw new Error(`No se pudo guardar el logotipo (${updateError.message}) ni limpiar el archivo subido (${cleanupError.message}).`);
    }
    throw new Error(`No se pudo guardar el logotipo: ${updateError.message}`);
  }
  const oldLogoPath = brand.logo_url;
  const oldPathIsOwned = organizationId
    ? oldLogoPath?.startsWith(`${organizationId}/brands/`)
    : Boolean(oldLogoPath?.startsWith("brands/"));
  if (oldLogoPath && oldPathIsOwned && oldLogoPath !== path) {
    const { error: cleanupError } = await supabase.storage.from(bucket).remove([oldLogoPath]);
    if (cleanupError) throw new Error(`Se actualizó el logotipo pero el archivo anterior no pudo eliminarse: ${cleanupError.message}`);
  }
  revalidatePath("/admin/foods/brands");
  revalidatePath("/dashboard/foods/brands");
  redirect(organizationId ? "/dashboard/foods/brands?saved=1" : "/admin/foods/brands?saved=1");
}

export async function saveFoodPortion(formData: FormData) {
  const { supabase, organizationId } = await requireFoodWriteScope(formData);
  const foodId = text(formData, "food_id");
  if (!foodId) throw new Error("No se pudo determinar el alimento.");
  if (organizationId) {
    const { data: canManage, error: accessError } = await supabase.rpc("can_manage_food", { p_food_id: foodId });
    if (accessError || !canManage) throw new Error("No tienes permiso para administrar las porciones de este alimento.");
  }
  const { data: food, error: foodError } = await supabase
    .from("food")
    .select("base_unit,organization_id")
    .eq("id", foodId)
    .maybeSingle();
  if (foodError || !food) throw new Error("El alimento no existe o no está disponible.");
  if (food.organization_id !== organizationId) throw new Error("No puedes administrar porciones de otro catálogo.");
  const payload = {
    food_id: foodId,
    display_name: text(formData, "display_name"),
    equivalent_quantity: number(formData, "equivalent_quantity"),
    equivalent_unit: text(formData, "equivalent_unit"),
    is_default: formData.get("is_default") === "on",
  };
  if (!payload.display_name || payload.equivalent_quantity <= 0) {
    throw new Error("Completa el nombre y una cantidad mayor que cero.");
  }
  if (!["g", "ml"].includes(payload.equivalent_unit)) throw new Error("Unidad de porción inválida.");
  if (payload.equivalent_unit !== food.base_unit) {
    throw new Error(`La unidad de la porción debe coincidir con la unidad base (${food.base_unit}).`);
  }
  const portionId = text(formData, "id");
  if (portionId) {
    const { data: existingPortion, error: existingPortionError } = await supabase
      .from("food_portion")
      .select("id")
      .eq("id", portionId)
      .eq("food_id", foodId)
      .maybeSingle();
    if (existingPortionError || !existingPortion) {
      throw new Error("La porción no existe o no pertenece a este alimento.");
    }
  }
  const saved = portionId
    ? await supabase
        .from("food_portion")
        .update({ ...payload, is_default: false })
        .eq("id", portionId)
        .eq("food_id", foodId)
        .select("id")
        .single()
    : await supabase
        .from("food_portion")
        .insert({ ...payload, is_default: false })
        .select("id")
        .single();
  if (saved.error) throw new Error(`No se pudo guardar la porción: ${saved.error.message}`);
  if (payload.is_default) {
    const { error: clearDefaultsError } = await supabase
      .from("food_portion")
      .update({ is_default: false })
      .eq("food_id", foodId)
      .neq("id", saved.data.id);
    if (clearDefaultsError) throw new Error(`Se guardó la porción, pero no se pudo actualizar la predeterminada: ${clearDefaultsError.message}`);
    const { error: setDefaultError } = await supabase
      .from("food_portion")
      .update({ is_default: true })
      .eq("id", saved.data.id)
      .eq("food_id", foodId);
    if (setDefaultError) throw new Error(`Se guardó la porción, pero no se pudo establecer como predeterminada: ${setDefaultError.message}`);
  }
  revalidatePath("/admin/foods");
  revalidatePath("/dashboard/foods");
  redirect(`${organizationId ? "/dashboard/foods" : "/admin/foods"}/${foodId}/edit?saved=1`);
}

export async function deleteFoodPortion(formData: FormData) {
  const { supabase, organizationId } = await requireFoodWriteScope(formData);
  const foodId = text(formData, "food_id");
  const portionId = text(formData, "id");
  if (!foodId || !portionId) throw new Error("No se pudo determinar la porción.");
  const { data: canManage, error: permissionError } = await supabase.rpc("can_manage_food", {
    p_food_id: foodId,
  });
  if (permissionError || !canManage) throw new Error("No tienes permiso para administrar porciones de este alimento.");
  const { data: food, error: foodError } = await supabase
    .from("food")
    .select("organization_id")
    .eq("id", foodId)
    .maybeSingle();
  if (foodError || !food || food.organization_id !== organizationId) {
    throw new Error("El alimento no existe o no pertenece a este catálogo.");
  }
  const { data: deleted, error } = await supabase
    .from("food_portion")
    .delete()
    .eq("id", portionId)
    .eq("food_id", foodId)
    .select("id")
    .maybeSingle();
  if (error) throw new Error(`No se pudo eliminar la porción. Si se está utilizando, primero debe dejar de referenciarse: ${error.message}`);
  if (!deleted) throw new Error("La porción no existe o no pertenece a este alimento.");
  revalidatePath("/admin/foods");
  revalidatePath("/dashboard/foods");
  redirect(`${organizationId ? "/dashboard/foods" : "/admin/foods"}/${foodId}/edit?saved=1`);
}

export async function setFoodMediaPrimary(formData: FormData) {
  const { supabase, organizationId } = await requireFoodWriteScope(formData);
  const foodId = text(formData, "food_id");
  const mediaId = text(formData, "id");
  const { data: canManage, error: permissionError } = await supabase.rpc("can_manage_food", {
    p_food_id: foodId,
  });
  if (!foodId || !mediaId || permissionError || !canManage) {
    throw new Error("No tienes permiso para administrar imágenes de este alimento.");
  }
  const { data: food, error: foodError } = await supabase
    .from("food")
    .select("organization_id")
    .eq("id", foodId)
    .maybeSingle();
  if (foodError || !food || food.organization_id !== organizationId) throw new Error("El alimento no pertenece a este catálogo.");
  const { data: selectedMedia, error: selectedError } = await supabase
    .from("food_media")
    .select("storage_path")
    .eq("id", mediaId)
    .eq("food_id", foodId)
    .maybeSingle();
  if (selectedError || !selectedMedia) throw new Error("No se encontró la imagen seleccionada.");
  const { error: clearError } = await supabase
    .from("food_media")
    .update({ is_primary: false })
    .eq("food_id", foodId)
    .neq("storage_path", selectedMedia.storage_path);
  if (clearError) throw new Error(`No se pudo actualizar la imagen principal: ${clearError.message}`);
  const { error } = await supabase
    .from("food_media")
    .update({ is_primary: true })
    .eq("id", mediaId)
    .eq("food_id", foodId);
  if (error) throw new Error(`No se pudo establecer la imagen principal: ${error.message}`);
  revalidatePath("/admin/foods");
  revalidatePath("/dashboard/foods");
  redirect(`${organizationId ? "/dashboard/foods" : "/admin/foods"}/${foodId}/edit?saved=1`);
}

export async function reorderFoodMedia(formData: FormData) {
  const { supabase, organizationId } = await requireFoodWriteScope(formData);
  const foodId = text(formData, "food_id");
  const mediaId = text(formData, "id");
  const displayOrder = Number(text(formData, "display_order"));
  if (!foodId || !mediaId || !Number.isInteger(displayOrder) || displayOrder < 0) {
    throw new Error("El orden de la imagen no es válido.");
  }
  const { data: canManage, error: permissionError } = await supabase.rpc("can_manage_food", {
    p_food_id: foodId,
  });
  if (permissionError || !canManage) throw new Error("No tienes permiso para ordenar imágenes.");
  const { data: food } = await supabase.from("food").select("organization_id").eq("id", foodId).maybeSingle();
  if (!food || food.organization_id !== organizationId) throw new Error("El alimento no pertenece a este catálogo.");
  const { data: updated, error } = await supabase
    .from("food_media")
    .update({ display_order: displayOrder })
    .eq("id", mediaId)
    .eq("food_id", foodId)
    .select("id")
    .maybeSingle();
  if (error) throw new Error(`No se pudo guardar el orden: ${error.message}`);
  if (!updated) throw new Error("La imagen no existe o no pertenece a este alimento.");
  revalidatePath("/admin/foods");
  revalidatePath("/dashboard/foods");
  redirect(`${organizationId ? "/dashboard/foods" : "/admin/foods"}/${foodId}/edit?saved=1`);
}

export async function deleteFoodMedia(formData: FormData) {
  const { supabase, organizationId } = await requireFoodWriteScope(formData);
  const foodId = text(formData, "food_id");
  const mediaId = text(formData, "id");
  const { data: canManage, error: permissionError } = await supabase.rpc("can_manage_food", {
    p_food_id: foodId,
  });
  if (!foodId || !mediaId || permissionError || !canManage) {
    throw new Error("No tienes permiso para eliminar imágenes de este alimento.");
  }
  const { data: food, error: foodError } = await supabase
    .from("food")
    .select("organization_id")
    .eq("id", foodId)
    .maybeSingle();
  if (foodError || !food || food.organization_id !== organizationId) throw new Error("El alimento no pertenece a este catálogo.");
  const { data: media, error: mediaError } = await supabase
    .from("food_media")
    .select("storage_path,is_primary")
    .eq("id", mediaId)
    .eq("food_id", foodId)
    .maybeSingle();
  if (mediaError || !media) throw new Error("No se encontró la imagen seleccionada.");
  if (
    (organizationId && !media.storage_path.startsWith(`${organizationId}/foods/`)) ||
    (!organizationId && !media.storage_path.startsWith("foods/"))
  ) {
    throw new Error("La ruta de la imagen no corresponde al bucket y catálogo esperado.");
  }
  const { error: deleteRowError } = await supabase
    .from("food_media")
    .delete()
    .eq("id", mediaId)
    .eq("food_id", foodId);
  if (deleteRowError) throw new Error(`No se pudo quitar el registro de imagen: ${deleteRowError.message}`);
  const bucket = organizationId ? "food-organizations" : "food-global";
  const { error: storageError } = await supabase.storage.from(bucket).remove([media.storage_path]);
  if (storageError) throw new Error(`Se quitó la referencia de la imagen, pero el archivo no pudo eliminarse: ${storageError.message}`);
  if (media.is_primary) {
    const { data: nextPrimary, error: nextPrimaryError } = await supabase
      .from("food_media")
      .select("id")
      .eq("food_id", foodId)
      .order("display_order")
      .limit(1)
      .maybeSingle();
    if (nextPrimaryError) throw new Error(`La imagen fue eliminada, pero no se pudo elegir otra principal: ${nextPrimaryError.message}`);
    if (nextPrimary) {
      const { error: primaryError } = await supabase
        .from("food_media")
        .update({ is_primary: true })
        .eq("id", nextPrimary.id);
      if (primaryError) throw new Error(`La imagen fue eliminada, pero no se pudo elegir otra principal: ${primaryError.message}`);
    }
  }
  revalidatePath("/admin/foods");
  revalidatePath("/dashboard/foods");
  redirect(`${organizationId ? "/dashboard/foods" : "/admin/foods"}/${foodId}/edit?saved=1`);
}
export async function recalculateRecipe(formData: FormData) {
  const { supabase, organizationId } = await requireFoodWriteScope(formData);
  const foodId = text(formData, "food_id");
  if (!foodId) throw new Error("No se pudo determinar la receta.");
  if (organizationId) {
    const { data: canManage, error: accessError } = await supabase.rpc("can_manage_recipe", { p_recipe_food_id: foodId });
    if (accessError || !canManage) throw new Error("No tienes permiso para recalcular esta receta.");
  }
  const { data: recipe, error: recipeError } = await supabase
    .from("food")
    .select("id,organization_id,food_type")
    .eq("id", foodId)
    .maybeSingle();
  if (recipeError || !recipe || recipe.organization_id !== organizationId || recipe.food_type !== "recipe") {
    throw new Error("La receta no existe o no pertenece a este catálogo.");
  }
  const { error } = await supabase.rpc("recalculate_food_recipe", { p_food_id: foodId });
  if (error) {
    if (/Could not find the function|function .* does not exist|recalculate_food_recipe.*schema cache/i.test(error.message)) {
      throw new Error(`Supabase no pudo resolver public.recalculate_food_recipe(UUID) con el argumento p_food_id. Verifica la función, el nombre de su argumento y la caché de API: ${error.message}`);
    }
    throw new Error(`No se pudo recalcular la receta: ${error.message}`);
  }
  revalidatePath("/admin/foods");
  revalidatePath("/dashboard/foods");
  redirect(`${organizationId ? "/dashboard/foods" : "/admin/foods"}/${foodId}/recipe?saved=1`);
}

export async function uploadFoodMedia(formData: FormData) {
  const { supabase, organizationId } = await requireFoodWriteScope(formData);
  const foodId = text(formData, "food_id");
  const file = formData.get("file");
  if (!foodId || !(file instanceof File) || file.size === 0) {
    throw new Error("Selecciona una imagen válida.");
  }
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    throw new Error("La imagen debe ser JPG, PNG o WebP.");
  }
  if (file.size > 10 * 1024 * 1024) throw new Error("La imagen no puede superar 10 MB.");
  const { data: canManage, error: accessError } = await supabase.rpc("can_manage_food", { p_food_id: foodId });
  if (accessError || !canManage) throw new Error("No tienes permiso para administrar imágenes de este alimento.");
  const { data: food, error: foodError } = await supabase
    .from("food")
    .select("organization_id")
    .eq("id", foodId)
    .maybeSingle();
  if (foodError || !food || food.organization_id !== organizationId) {
    throw new Error("El alimento no existe o no pertenece a este catálogo.");
  }

  const extension = file.type === "image/jpeg" ? "jpg" : file.type === "image/png" ? "png" : "webp";
  const bucket = organizationId ? "food-organizations" : "food-global";
  const path = organizationId
    ? `${organizationId}/foods/${foodId}/${crypto.randomUUID()}.${extension}`
    : `foods/${foodId}/${crypto.randomUUID()}.${extension}`;
  const { error: uploadError } = await supabase.storage.from(bucket).upload(path, file, {
    contentType: file.type,
    upsert: false,
  });
  if (uploadError) throw new Error(`No se pudo subir la imagen: ${uploadError.message}`);
  const { data: media, error } = await supabase.from("food_media").insert({
    food_id: foodId,
    storage_path: path,
    media_type: "image",
    is_primary: false,
    display_order: 0,
  }).select("id").single();
  if (error) {
    const { error: cleanupError } = await supabase.storage.from(bucket).remove([path]);
    if (cleanupError) throw new Error(`No se pudo registrar la imagen y tampoco limpiar el archivo subido: ${cleanupError.message}`);
    throw new Error(`No se pudo registrar la imagen: ${error.message}`);
  }
  if (formData.get("is_primary") === "on") {
    const { error: clearPrimaryError } = await supabase
      .from("food_media")
      .update({ is_primary: false })
      .eq("food_id", foodId)
      .neq("storage_path", path);
    if (clearPrimaryError) throw new Error(`Se registró la imagen pero no se pudo actualizar la principal: ${clearPrimaryError.message}`);
    const { error: setPrimaryError } = await supabase
      .from("food_media")
      .update({ is_primary: true })
      .eq("id", media.id)
      .eq("food_id", foodId);
    if (setPrimaryError) throw new Error(`Se registró la imagen pero no se pudo establecer como principal: ${setPrimaryError.message}`);
  }
  revalidatePath("/admin/foods");
  revalidatePath("/dashboard/foods");
  redirect(`${organizationId ? "/dashboard/foods" : "/admin/foods"}/${foodId}/edit?saved=1`);
}

export async function saveRecipeDetails(formData: FormData) {
  const { supabase, organizationId } = await requireFoodWriteScope(formData);
  const foodId = text(formData, "food_id");
  if (!foodId) throw new Error("No se pudo determinar la receta.");
  if (organizationId) {
    const { data: canManage, error: accessError } = await supabase.rpc("can_manage_recipe", { p_recipe_food_id: foodId });
    if (accessError || !canManage) throw new Error("No tienes permiso para administrar esta receta.");
  }
  const { data: recipe, error: recipeError } = await supabase
    .from("food")
    .select("organization_id,food_type,base_unit")
    .eq("id", foodId)
    .maybeSingle();
  if (recipeError || !recipe || recipe.organization_id !== organizationId || recipe.food_type !== "recipe") {
    throw new Error("La receta no existe o no pertenece a este catálogo.");
  }
  const payload = {
    food_id: foodId,
    yield_quantity: number(formData, "yield_quantity"),
    yield_unit: text(formData, "yield_unit"),
    servings: text(formData, "servings") ? number(formData, "servings") : null,
    preparation: text(formData, "preparation") || null,
  };
  if (payload.yield_quantity <= 0) throw new Error("El rendimiento debe ser mayor que cero.");
  if (!["g", "ml"].includes(payload.yield_unit)) throw new Error("El rendimiento debe expresarse en g o ml.");
  if (payload.yield_unit !== recipe.base_unit) {
    throw new Error(`La unidad del rendimiento debe coincidir con la unidad base de la receta (${recipe.base_unit}).`);
  }
  const { error } = await supabase.from("food_recipe").upsert(payload, { onConflict: "food_id" });
  if (error) throw new Error(`No se pudo guardar la receta: ${error.message}`);
  revalidatePath("/dashboard/foods");
  revalidatePath("/admin/foods");
  redirect(`${organizationId ? "/dashboard/foods" : "/admin/foods"}/${foodId}/recipe?saved=1`);
}

export async function saveRecipeItem(formData: FormData) {
  const { supabase, organizationId } = await requireFoodWriteScope(formData);
  const recipeFoodId = text(formData, "recipe_food_id");
  const ingredientFoodId = text(formData, "ingredient_food_id");
  if (!recipeFoodId || !ingredientFoodId) throw new Error("Selecciona la receta y el ingrediente.");
  const { data: canManage, error: permissionError } = await supabase.rpc("can_manage_recipe", {
    p_recipe_food_id: recipeFoodId,
  });
  if (permissionError || !canManage) throw new Error("No tienes permiso para administrar esta receta.");
  const { data: recipe, error: recipeError } = await supabase
    .from("food")
    .select("organization_id,food_type")
    .eq("id", recipeFoodId)
    .maybeSingle();
  if (recipeError || !recipe || recipe.organization_id !== organizationId || recipe.food_type !== "recipe") {
    throw new Error("La receta no existe o no pertenece a este catálogo.");
  }
  const { data: canUseIngredient, error: canUseError } = await supabase.rpc("can_use_food_in_recipe", {
    p_recipe_food_id: recipeFoodId,
    p_ingredient_food_id: ingredientFoodId,
  });
  if (canUseError || !canUseIngredient) {
    throw new Error("El ingrediente no pertenece a un catálogo que esta receta pueda utilizar.");
  }
  const { data: ingredient, error: ingredientError } = await supabase
    .from("food")
    .select("name,calories,protein,carbohydrates,fats,fiber,sugar,sodium,base_unit,organization_id")
    .eq("id", ingredientFoodId)
    .maybeSingle();
  if (ingredientError || !ingredient) throw new Error("No se pudo cargar el ingrediente seleccionado.");
  const allowedIngredient = organizationId
    ? ingredient.organization_id === null || ingredient.organization_id === organizationId
    : ingredient.organization_id === null;
  if (!allowedIngredient) throw new Error("El ingrediente no pertenece a un catálogo permitido.");
  const quantity = number(formData, "quantity");
  const unit = text(formData, "unit");
  const itemId = text(formData, "item_id");
  if (quantity <= 0) throw new Error("La cantidad debe ser mayor que cero.");
  if (!["g", "ml"].includes(unit)) throw new Error("Unidad de ingrediente inválida.");
  if (unit !== ingredient.base_unit) throw new Error(`La unidad debe coincidir con la unidad base del ingrediente (${ingredient.base_unit}).`);
  const payload = {
    recipe_food_id: recipeFoodId,
    ingredient_food_id: ingredientFoodId,
    quantity,
    unit,
    ingredient_name_snapshot: ingredient.name,
    calories_snapshot: ingredient.calories,
    protein_snapshot: ingredient.protein,
    carbohydrates_snapshot: ingredient.carbohydrates,
    fats_snapshot: ingredient.fats,
    fiber_snapshot: ingredient.fiber,
    sugar_snapshot: ingredient.sugar,
    sodium_snapshot: ingredient.sodium,
  };
  if (itemId) {
    const { data: previousItem, error: previousItemError } = await supabase
      .from("food_recipe_item")
      .select("ingredient_food_id,ingredient_name_snapshot,calories_snapshot,protein_snapshot,carbohydrates_snapshot,fats_snapshot,fiber_snapshot,sugar_snapshot,sodium_snapshot")
      .eq("id", itemId)
      .eq("recipe_food_id", recipeFoodId)
      .maybeSingle();
    if (previousItemError || !previousItem) throw new Error("No se encontró el ingrediente que intentas editar.");
    if (previousItem.ingredient_food_id === ingredientFoodId) {
      payload.ingredient_name_snapshot = previousItem.ingredient_name_snapshot;
      payload.calories_snapshot = previousItem.calories_snapshot;
      payload.protein_snapshot = previousItem.protein_snapshot;
      payload.carbohydrates_snapshot = previousItem.carbohydrates_snapshot;
      payload.fats_snapshot = previousItem.fats_snapshot;
      payload.fiber_snapshot = previousItem.fiber_snapshot;
      payload.sugar_snapshot = previousItem.sugar_snapshot;
      payload.sodium_snapshot = previousItem.sodium_snapshot;
    }
  }
  const result = itemId
    ? await supabase
        .from("food_recipe_item")
        .update(payload)
        .eq("id", itemId)
        .eq("recipe_food_id", recipeFoodId)
    : await supabase.from("food_recipe_item").insert(payload);
  const { error } = result;
  if (error) throw new Error(`No se pudo agregar el ingrediente: ${error.message}`);
  revalidatePath("/dashboard/foods");
  revalidatePath("/admin/foods");
  redirect(`${organizationId ? "/dashboard/foods" : "/admin/foods"}/${recipeFoodId}/recipe?saved=1`);
}

export async function deleteRecipeItem(formData: FormData) {
  const { supabase, organizationId } = await requireFoodWriteScope(formData);
  const recipeFoodId = text(formData, "recipe_food_id");
  const itemId = text(formData, "item_id");
  if (!recipeFoodId || !itemId) throw new Error("No se pudo determinar el ingrediente.");
  if (organizationId) {
    const { data: canManage, error: accessError } = await supabase.rpc("can_manage_recipe", { p_recipe_food_id: recipeFoodId });
    if (accessError || !canManage) throw new Error("No tienes permiso para modificar esta receta.");
  }
  const { data: recipe, error: recipeError } = await supabase
    .from("food")
    .select("organization_id")
    .eq("id", recipeFoodId)
    .maybeSingle();
  if (recipeError || !recipe || recipe.organization_id !== organizationId) {
    throw new Error("La receta no existe o no pertenece a este catálogo.");
  }
  const { error } = await supabase
    .from("food_recipe_item")
    .delete()
    .eq("id", itemId)
    .eq("recipe_food_id", recipeFoodId);
  if (error) throw new Error(`No se pudo quitar el ingrediente: ${error.message}`);
  revalidatePath("/dashboard/foods");
  revalidatePath("/admin/foods");
  redirect(`${organizationId ? "/dashboard/foods" : "/admin/foods"}/${recipeFoodId}/recipe?saved=1`);
}
