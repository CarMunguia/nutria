"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getClientManagementContext } from "@/features/clients/lib/context";
import { clientGenders, clientStatuses } from "@/features/clients/types";
import { getCurrentUser } from "@/lib/supabase/auth-user";

export type ClientFormState = {
  error: string | null;
};

const imageTypes: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

function formString(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

async function hasExpectedImageSignature(file: File): Promise<boolean> {
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  if (file.type === "image/jpeg") {
    return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  if (file.type === "image/png") {
    return (
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a
    );
  }
  if (file.type === "image/webp") {
    return (
      bytes[0] === 0x52 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x46 &&
      bytes[8] === 0x57 &&
      bytes[9] === 0x45 &&
      bytes[10] === 0x42 &&
      bytes[11] === 0x50
    );
  }
  return false;
}

function messageFromDatabase(error: string): string {
  if (error.includes("CLIENT_LIMIT_REACHED")) {
    return "Alcanzaste el límite de asesorados activos de tu plan. Actualiza tu suscripción o libera un espacio.";
  }
  if (error.includes("NO_VALID_SUBSCRIPTION")) {
    return "No hay una suscripción vigente para esta organización. Revisa tu plan antes de registrar asesorados.";
  }
  if (error.includes("ACTIVE_ORGANIZATION_MEMBERSHIP_REQUIRED")) {
    return "Tu membresía no está activa o no tiene permiso para administrar asesorados.";
  }
  return `No se pudo guardar el asesorado: ${error}`;
}

function validClientId(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value
  );
}

function validatePersonalFields(formData: FormData): string | null {
  const firstName = formString(formData, "first_name");
  const lastName = formString(formData, "last_name");
  const email = formString(formData, "email");
  const phone = formString(formData, "phone");
  const dateOfBirth = formString(formData, "date_of_birth");
  const gender = formString(formData, "gender");

  if (!firstName || firstName.length > 100) {
    return "El nombre es obligatorio y debe tener máximo 100 caracteres.";
  }
  if (!lastName || lastName.length > 100) {
    return "Los apellidos son obligatorios y deben tener máximo 100 caracteres.";
  }
  if (email && (email.length > 255 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
    return "Escribe un correo electrónico válido.";
  }
  if (
    phone &&
    (!/^\+?[0-9\s().-]{7,30}$/.test(phone) ||
      phone.replace(/\D/g, "").length < 7 ||
      phone.replace(/\D/g, "").length > 15)
  ) {
    return "Escribe un teléfono válido con código de país si corresponde.";
  }
  if (
    dateOfBirth &&
    (!/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth) ||
      Number.isNaN(Date.parse(`${dateOfBirth}T00:00:00`)) ||
      new Date(`${dateOfBirth}T00:00:00`).toISOString().slice(0, 10) !== dateOfBirth ||
      dateOfBirth > new Date().toISOString().slice(0, 10))
  ) {
    return "La fecha de nacimiento debe ser válida y no puede estar en el futuro.";
  }
  if (gender && !clientGenders.includes(gender as (typeof clientGenders)[number])) {
    return "Selecciona una opción de género válida.";
  }
  return null;
}

export async function createClientAction(
  _previousState: ClientFormState,
  formData: FormData
): Promise<ClientFormState> {
  const firstName = formString(formData, "first_name");
  const lastName = formString(formData, "last_name");
  const email = formString(formData, "email");
  const phone = formString(formData, "phone");
  const dateOfBirth = formString(formData, "date_of_birth");
  const gender = formString(formData, "gender");
  const status = formString(formData, "status") || "active";
  const avatar = formData.get("avatar");

  const personalFieldsError = validatePersonalFields(formData);
  if (personalFieldsError) return { error: personalFieldsError };
  if (!clientStatuses.includes(status as (typeof clientStatuses)[number])) {
    return { error: "Selecciona un estado válido." };
  }

  if (avatar !== null && !(avatar instanceof File)) {
    return { error: "El archivo de fotografía no es válido." };
  }
  if (avatar instanceof File && avatar.size > 5 * 1024 * 1024) {
    return { error: "La fotografía debe pesar máximo 5 MB." };
  }
  if (avatar instanceof File && avatar.size > 0 && !imageTypes[avatar.type]) {
    return { error: "La fotografía debe estar en formato JPG, PNG o WebP." };
  }
  if (avatar instanceof File && avatar.size > 0 && !(await hasExpectedImageSignature(avatar))) {
    return { error: "El archivo no coincide con un formato de imagen JPG, PNG o WebP válido." };
  }

  const { supabase, user } = await getCurrentUser();
  if (!user) return { error: "Tu sesión terminó. Inicia sesión para continuar." };

  let context: Awaited<ReturnType<typeof getClientManagementContext>>;
  try {
    context = await getClientManagementContext(supabase, user.id);
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : "No se pudo verificar tu organización.",
    };
  }
  if (!context.hasValidSubscription) {
    return {
      error: "No hay una suscripción vigente para esta organización. Revisa tu plan antes de registrar asesorados.",
    };
  }

  const clientId = crypto.randomUUID();
  let avatarPath: string | null = null;
  let avatarUrl: string | null = null;

  if (avatar instanceof File && avatar.size > 0) {
    const extension = imageTypes[avatar.type];
    avatarPath = `${user.id}/clients/${clientId}/avatar.${extension}`;
    const { error: uploadError } = await supabase.storage
      .from("nutria-avatars")
      .upload(avatarPath, avatar, { contentType: avatar.type, upsert: false });

    if (uploadError) {
      return { error: `No se pudo subir la fotografía: ${uploadError.message}` };
    }

    avatarUrl = supabase.storage.from("nutria-avatars").getPublicUrl(avatarPath).data.publicUrl;
  }

  const { data: createdId, error: createError } = await supabase.rpc("create_client_with_health_profile", {
    p_client_id: clientId,
    p_organization_id: context.organization.id,
    p_first_name: firstName,
    p_last_name: lastName,
    p_email: email || null,
    p_phone: phone || null,
    p_avatar_url: avatarUrl,
    p_date_of_birth: dateOfBirth || null,
    p_gender: gender || null,
    p_status: status,
  });

  if (createError || !createdId) {
    if (avatarPath) {
      const { error: cleanupError } = await supabase.storage
        .from("nutria-avatars")
        .remove([avatarPath]);
      if (cleanupError) {
        return {
          error: `${createError ? messageFromDatabase(createError.message) : "No se confirmó el registro del asesorado."} También falló la limpieza de la fotografía: ${cleanupError.message}`,
        };
      }
    }
    return {
      error: createError
        ? messageFromDatabase(createError.message)
        : "No se confirmó el registro del asesorado. Vuelve a intentarlo.",
    };
  }

  revalidatePath("/dashboard/clients");
  redirect("/dashboard/clients?created=1");
}

export async function updateClientAction(
  _previousState: ClientFormState,
  formData: FormData
): Promise<ClientFormState> {
  const clientId = formString(formData, "client_id");
  const personalFieldsError = validatePersonalFields(formData);
  if (!validClientId(clientId)) return { error: "El identificador del asesorado no es válido." };
  if (personalFieldsError) return { error: personalFieldsError };

  const { supabase, user } = await getCurrentUser();
  if (!user) return { error: "Tu sesión terminó. Inicia sesión para continuar." };

  let context: Awaited<ReturnType<typeof getClientManagementContext>>;
  try {
    context = await getClientManagementContext(supabase, user.id);
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : "No se pudo verificar tu organización.",
    };
  }

  const { data: currentClient, error: clientError } = await supabase
    .from("client")
    .select("id")
    .eq("id", clientId)
    .eq("organization_id", context.organization.id)
    .maybeSingle();
  if (clientError) return { error: `No se pudo verificar el asesorado: ${clientError.message}` };
  if (!currentClient) return { error: "No encontramos este asesorado en tu organización." };

  const avatar = formData.get("avatar");
  if (avatar !== null && !(avatar instanceof File)) {
    return { error: "El archivo de fotografía no es válido." };
  }
  if (avatar instanceof File && avatar.size > 5 * 1024 * 1024) {
    return { error: "La fotografía debe pesar máximo 5 MB." };
  }
  if (avatar instanceof File && avatar.size > 0 && !imageTypes[avatar.type]) {
    return { error: "La fotografía debe estar en formato JPG, PNG o WebP." };
  }
  if (avatar instanceof File && avatar.size > 0 && !(await hasExpectedImageSignature(avatar))) {
    return { error: "El archivo no coincide con un formato de imagen JPG, PNG o WebP válido." };
  }

  let avatarPath: string | null = null;
  let avatarUrl: string | null = null;
  if (avatar instanceof File && avatar.size > 0) {
    avatarPath = `${user.id}/clients/${clientId}/avatar-${crypto.randomUUID()}.${imageTypes[avatar.type]}`;
    const { error: uploadError } = await supabase.storage
      .from("nutria-avatars")
      .upload(avatarPath, avatar, { contentType: avatar.type, upsert: false });
    if (uploadError) return { error: `No se pudo subir la fotografía: ${uploadError.message}` };
    avatarUrl = supabase.storage.from("nutria-avatars").getPublicUrl(avatarPath).data.publicUrl;
  }

  const changes = {
    first_name: formString(formData, "first_name"),
    last_name: formString(formData, "last_name"),
    email: formString(formData, "email") || null,
    phone: formString(formData, "phone") || null,
    date_of_birth: formString(formData, "date_of_birth") || null,
    gender: formString(formData, "gender") || null,
    updated_at: new Date().toISOString(),
    ...(avatarUrl ? { avatar_url: avatarUrl } : {}),
  };
  const { data: updatedClient, error: updateError } = await supabase
    .from("client")
    .update(changes)
    .eq("id", clientId)
    .eq("organization_id", context.organization.id)
    .select("id")
    .maybeSingle();

  if (updateError || !updatedClient) {
    if (avatarPath) {
      const { error: cleanupError } = await supabase.storage
        .from("nutria-avatars")
        .remove([avatarPath]);
      if (cleanupError) {
        return {
          error: `No se pudo guardar el asesorado: ${updateError?.message ?? "el registro dejó de estar disponible"}. También falló la limpieza de la fotografía: ${cleanupError.message}`,
        };
      }
    }
    return {
      error: `No se pudo guardar el asesorado: ${updateError?.message ?? "el registro dejó de estar disponible"}`,
    };
  }

  revalidatePath("/dashboard/clients");
  revalidatePath(`/dashboard/clients/${clientId}`);
  redirect(`/dashboard/clients/${clientId}?updated=1`);
}

export async function changeClientStatusAction(
  _previousState: ClientFormState,
  formData: FormData
): Promise<ClientFormState> {
  const clientId = formString(formData, "client_id");
  const status = formString(formData, "status");
  if (!validClientId(clientId)) {
    return { error: "El identificador del asesorado no es válido." };
  }
  if (!clientStatuses.includes(status as (typeof clientStatuses)[number])) {
    return { error: "El estado seleccionado no es válido." };
  }

  const { supabase, user } = await getCurrentUser();
  if (!user) return { error: "Tu sesión terminó. Inicia sesión para continuar." };

  let context: Awaited<ReturnType<typeof getClientManagementContext>>;
  try {
    context = await getClientManagementContext(supabase, user.id);
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : "No se pudo verificar tu organización.",
    };
  }

  const { data: updatedClient, error } = await supabase
    .from("client")
    .update({ status, updated_at: new Date().toISOString() })
    .eq("id", clientId)
    .eq("organization_id", context.organization.id)
    .select("id")
    .maybeSingle();

  if (error) return { error: messageFromDatabase(error.message) };
  if (!updatedClient) {
    return { error: "No encontramos este asesorado en tu organización." };
  }

  revalidatePath("/dashboard/clients");
  revalidatePath(`/dashboard/clients/${clientId}`);
  redirect(`/dashboard/clients/${clientId}?status=updated`);
}
