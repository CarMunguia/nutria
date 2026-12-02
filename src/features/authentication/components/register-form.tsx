"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";

type RegistrationFormProps = {
  resume: boolean;
  confirmed: boolean;
  initialMetadata: Record<string, unknown>;
  initialPlan: string;
  initialInterval: "monthly" | "yearly";
};

type Gender = "" | "male" | "female" | "other" | "prefer_not_to_say";

function metadataString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function authErrorMessage(message: string): string {
  if (/already registered|already exists/i.test(message)) {
    return "Ya existe una cuenta con ese correo. Inicia sesión para continuar tu registro.";
  }
  if (/row-level security|permission denied/i.test(message)) {
    return "Supabase todavía no permite guardar tu perfil. Aplica la migración de perfil indicada en el README y vuelve a intentarlo.";
  }
  if (/could not find the table|schema cache|relation .*profile.* does not exist/i.test(message)) {
    return "Supabase aún no tiene preparada la tabla del perfil. Revisa las migraciones indicadas en el README.";
  }
  return message;
}

function storageErrorMessage(message: string): string {
  if (/bucket not found/i.test(message)) {
    return "No se encontró el bucket de fotos. Aplica la migración de Storage indicada en el README.";
  }
  if (/row-level security|permission denied/i.test(message)) {
    return "Storage rechazó la foto. Revisa las políticas del bucket en la migración de Supabase.";
  }
  return `No se pudo subir la foto: ${message}`;
}

async function uploadAvatar(
  supabase: ReturnType<typeof createClient>,
  userId: string,
  file: File
): Promise<string> {
  const extensions: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
  };
  const extension = extensions[file.type];
  if (!extension || file.size > 5 * 1024 * 1024) {
    throw new Error("Elige una imagen JPG, PNG o WebP de máximo 5 MB.");
  }

  const path = `${userId}/${crypto.randomUUID()}.${extension}`;
  const { error } = await supabase.storage
    .from("nutria-avatars")
    .upload(path, file, { contentType: file.type, upsert: false });
  if (error) throw new Error(storageErrorMessage(error.message));
  return supabase.storage.from("nutria-avatars").getPublicUrl(path).data.publicUrl;
}

export function RegisterForm({
  resume,
  confirmed,
  initialMetadata,
  initialPlan,
  initialInterval,
}: RegistrationFormProps) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [avatarWarning, setAvatarWarning] = useState("");
  const [firstName, setFirstName] = useState(
    metadataString(initialMetadata.first_name)
  );
  const [lastName, setLastName] = useState(
    metadataString(initialMetadata.last_name)
  );
  const [phone, setPhone] = useState(metadataString(initialMetadata.phone));
  const [dateOfBirth, setDateOfBirth] = useState(
    metadataString(initialMetadata.date_of_birth)
  );
  const [gender, setGender] = useState<Gender>(
    (metadataString(initialMetadata.gender) as Gender) || ""
  );
  const [avatar, setAvatar] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (avatarPreview) URL.revokeObjectURL(avatarPreview);
    };
  }, [avatarPreview]);

  async function saveProfile(
    userId: string,
    supabase: ReturnType<typeof createClient>,
    fallbackAvatarUrl: string | null
  ) {
    const { error } = await supabase.from("profile").upsert(
      {
        id: userId,
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        phone: phone.trim() || null,
        avatar_url: fallbackAvatarUrl,
        date_of_birth: dateOfBirth || null,
        gender: gender || null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "id" }
    );
    if (error) throw new Error(`No se pudo guardar el perfil: ${authErrorMessage(error.message)}`);

    if (!avatar) return "";

    try {
      const avatarUrl = await uploadAvatar(supabase, userId, avatar);
      const { error: updateError } = await supabase
        .from("profile")
        .update({ avatar_url: avatarUrl, updated_at: new Date().toISOString() })
        .eq("id", userId);
      if (updateError) {
        throw new Error(
          `El perfil quedó guardado, pero no se pudo asociar la foto: ${authErrorMessage(updateError.message)}`
        );
      }
      return "";
    } catch (error) {
      if (!(error instanceof Error)) throw error;
      setAvatarWarning(error.message);
      return error.message;
    }
  }

  function continueToOnboarding() {
    window.sessionStorage.removeItem("nutria.pendingSignupEmail");
    router.push(
      `/onboarding?plan=${encodeURIComponent(initialPlan)}&interval=${initialInterval}`
    );
    router.refresh();
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    setAvatarWarning("");

    try {
      const supabase = createClient();
      if (resume) {
        const { data, error } = await supabase.auth.getUser();
        if (error) throw new Error(error.message);
        if (!data.user) throw new Error("Inicia sesión para completar tu perfil.");
        const uploadWarning = await saveProfile(
          data.user.id,
          supabase,
          metadataString(data.user.user_metadata?.avatar_url) || null
        );
        if (!uploadWarning) continueToOnboarding();
        return;
      }

      const formData = new FormData(event.currentTarget);
      const email = String(formData.get("email") ?? "").trim();
      const password = String(formData.get("password") ?? "");
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            first_name: firstName.trim(),
            last_name: lastName.trim(),
            phone: phone.trim(),
            date_of_birth: dateOfBirth,
            gender,
            plan_slug: initialPlan,
            billing_interval: initialInterval,
          },
          emailRedirectTo: new URL(
            "/auth/confirm?next=/onboarding",
            process.env.NEXT_PUBLIC_SITE_URL || window.location.origin
          ).toString(),
        },
      });

      if (error) {
        if (/already registered|already exists/i.test(error.message)) {
          window.sessionStorage.setItem("nutria.pendingSignupEmail", email);
        }
        throw new Error(authErrorMessage(error.message));
      }
      if (!data.user) throw new Error("No se pudo crear la cuenta.");
      window.sessionStorage.setItem("nutria.pendingSignupEmail", email);
      if (!data.session) {
        setMessage(
          "Tu cuenta quedó registrada. Confirma tu correo y después inicia sesión; retomaremos tu perfil desde aquí."
        );
        return;
      }

      const uploadWarning = await saveProfile(data.user.id, supabase, null);
      if (!uploadWarning) {
        window.sessionStorage.removeItem("nutria.pendingSignupEmail");
        continueToOnboarding();
      }
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "No se pudo guardar la información."
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      {!resume && (
        <>
          <div className="grid gap-5 sm:grid-cols-2">
            <label className="block text-sm font-semibold">
              Correo electrónico
              <input
                name="email"
                type="email"
                autoComplete="email"
                required
                className="mt-2 w-full rounded-xl border border-[#1E4D3B]/15 px-4 py-3 font-normal outline-none focus:border-[#1E4D3B]"
              />
            </label>
            <label className="block text-sm font-semibold">
              Contraseña
              <input
                name="password"
                type="password"
                autoComplete="new-password"
                minLength={8}
                required
                className="mt-2 w-full rounded-xl border border-[#1E4D3B]/15 px-4 py-3 font-normal outline-none focus:border-[#1E4D3B]"
              />
            </label>
          </div>
          <p className="text-xs text-[#1F2A24]/55">
            Usa al menos 8 caracteres. La validación final de credenciales la realiza Supabase Auth.
          </p>
          <p className="rounded-xl bg-[#E6F1F2] px-4 py-3 text-sm leading-6 text-[#1E4D3B]">
            Usaremos este correo para guardar tu avance. Si necesitas retomarlo, inicia sesión con la misma dirección después de confirmar tu cuenta.
          </p>
        </>
      )}

      <div className="grid gap-5 sm:grid-cols-2">
        <label className="block text-sm font-semibold">
          Nombre
          <input
            value={firstName}
            onChange={(event) => setFirstName(event.target.value)}
            maxLength={100}
            required
            autoComplete="given-name"
            className="mt-2 w-full rounded-xl border border-[#1E4D3B]/15 px-4 py-3 font-normal outline-none focus:border-[#1E4D3B]"
          />
        </label>
        <label className="block text-sm font-semibold">
          Apellido
          <input
            value={lastName}
            onChange={(event) => setLastName(event.target.value)}
            maxLength={100}
            required
            autoComplete="family-name"
            className="mt-2 w-full rounded-xl border border-[#1E4D3B]/15 px-4 py-3 font-normal outline-none focus:border-[#1E4D3B]"
          />
        </label>
        <label className="block text-sm font-semibold">
          Teléfono <span className="font-normal text-[#1F2A24]/45">(opcional)</span>
          <input
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            maxLength={30}
            autoComplete="tel"
            className="mt-2 w-full rounded-xl border border-[#1E4D3B]/15 px-4 py-3 font-normal outline-none focus:border-[#1E4D3B]"
          />
        </label>
        <label className="block text-sm font-semibold">
          Fecha de nacimiento <span className="font-normal text-[#1F2A24]/45">(opcional)</span>
          <input
            type="date"
            value={dateOfBirth}
            onChange={(event) => setDateOfBirth(event.target.value)}
            max={new Date().toISOString().slice(0, 10)}
            className="mt-2 w-full rounded-xl border border-[#1E4D3B]/15 px-4 py-3 font-normal outline-none focus:border-[#1E4D3B]"
          />
        </label>
        <label className="block text-sm font-semibold">
          Género <span className="font-normal text-[#1F2A24]/45">(opcional)</span>
          <select
            value={gender}
            onChange={(event) => setGender(event.target.value as Gender)}
            className="mt-2 w-full rounded-xl border border-[#1E4D3B]/15 bg-white px-4 py-3 font-normal outline-none focus:border-[#1E4D3B]"
          >
            <option value="">Prefiero no indicarlo</option>
            <option value="male">Hombre</option>
            <option value="female">Mujer</option>
            <option value="other">Otro</option>
            <option value="prefer_not_to_say">Prefiero no decirlo</option>
          </select>
        </label>
        <label className="block text-sm font-semibold">
          Foto de perfil <span className="font-normal text-[#1F2A24]/45">(opcional)</span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(event) => {
              const file = event.target.files?.[0] ?? null;
              setAvatar(file);
              setAvatarPreview(file ? URL.createObjectURL(file) : null);
            }}
            className="mt-2 block w-full text-sm font-normal file:mr-3 file:rounded-full file:border-0 file:bg-[#E6F1F2] file:px-4 file:py-2 file:font-semibold file:text-[#1E4D3B]"
          />
          <span className="mt-1 block text-xs font-normal text-[#1F2A24]/50">
            JPG, PNG o WebP; máximo 5 MB.
          </span>
          {avatarPreview && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={avatarPreview} alt="Vista previa del avatar" className="mt-3 h-16 w-16 rounded-full object-cover" />
          )}
        </label>
      </div>

      {confirmed && (
        <p
          role="status"
          className="rounded-xl bg-[#E6F1F2] px-4 py-3 text-sm leading-6 text-[#1E4D3B]"
        >
          ¡Correo confirmado! Tu registro está guardado. Completa tu perfil para continuar.
        </p>
      )}
      {message && (
        <div
          role="status"
          className="rounded-xl bg-[#F6F1E7] px-4 py-3 text-sm leading-6"
        >
          <p>{message}</p>
          {!resume &&
            (message.includes("Confirma tu correo") ||
              message.includes("Ya existe una cuenta")) && (
              <Link
                href="/login?confirmation=required"
                className="mt-2 inline-flex font-bold text-[#1E4D3B] underline"
              >
                Continuar con el mismo correo
              </Link>
            )}
        </div>
      )}
      {avatarWarning ? (
        <div className="space-y-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm leading-6 text-amber-950">
          <p>
            Tu perfil sí quedó guardado, pero la foto no: {avatarWarning}
          </p>
          <Button
            type="button"
            disabled={busy}
            className="w-full"
            onClick={continueToOnboarding}
          >
            Continuar sin foto
          </Button>
        </div>
      ) : (
        <Button
          disabled={busy}
          className="w-full disabled:cursor-wait"
        >
          {busy ? "Guardando..." : resume ? "Guardar perfil y continuar" : "Crear cuenta y continuar"}
        </Button>
      )}
      {!resume && (
        <p className="text-center text-sm text-[#1F2A24]/65">
          ¿Ya tienes cuenta?{" "}
          <Link href="/login" className="font-bold text-[#1E4D3B] underline">
            Inicia sesión
          </Link>
        </p>
      )}
    </form>
  );
}
