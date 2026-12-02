"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type CSSProperties, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import {
  formatPlanPrice,
  planPrice,
  type BillingInterval,
  type SubscriptionPlan,
} from "@/features/subscriptions/types";
import type {
  OrganizationRecord,
  OrganizationSettingsRecord,
  SignupStep,
} from "@/features/authentication/lib/progress";

type Props = {
  step: SignupStep;
  organization: OrganizationRecord | null;
  settings: OrganizationSettingsRecord | null;
  plans: SubscriptionPlan[];
  plansError: string | null;
  initialPlan: string;
  initialInterval: BillingInterval;
};

const defaults: OrganizationSettingsRecord = {
  primary_color: "#193B2A",
  secondary_color: "#FCFBF7",
  accent_color: "#D5A85B",
  background_color: "#FCFBF7",
  text_color: "#193B2A",
  font_family: "Inter",
  favicon_url: null,
  cover_url: null,
  language: "es",
  timezone: "America/Mexico_City",
};

const colorOptions = [
  ["primary_color", "Color principal"],
  ["secondary_color", "Color secundario"],
  ["accent_color", "Acento"],
  ["background_color", "Fondo"],
  ["text_color", "Texto"],
] as const;

const imageTypes: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

async function uploadOrganizationImage(
  userId: string,
  organizationId: string,
  file: File,
  label: string
): Promise<string> {
  const extension = imageTypes[file.type];
  if (!extension || file.size > 10 * 1024 * 1024) {
    throw new Error(`${label}: elige una imagen compatible de máximo 10 MB.`);
  }
  const supabase = createClient();
  const path = `${userId}/${organizationId}/${crypto.randomUUID()}-${label}.${extension}`;
  const { error } = await supabase.storage
    .from("nutria-organization-assets")
    .upload(path, file, { contentType: file.type, upsert: false });
  if (error) throw new Error(`No se pudo subir ${label}: ${error.message}`);
  return supabase.storage.from("nutria-organization-assets").getPublicUrl(path).data.publicUrl;
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block text-sm font-semibold">
      {label}
      {children}
    </label>
  );
}

export function OnboardingForm({
  step,
  organization,
  settings,
  plans,
  plansError,
  initialPlan,
  initialInterval,
}: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [name, setName] = useState("");
  const [type, setType] = useState("nutritionist");
  const [logo, setLogo] = useState<File | null>(null);
  const [theme, setTheme] = useState<OrganizationSettingsRecord>(
    settings ?? defaults
  );
  const [planSlug, setPlanSlug] = useState(
    plans.some((plan) => plan.slug === initialPlan)
      ? initialPlan
      : plans[0]?.slug ?? ""
  );
  const [interval, setInterval] = useState<BillingInterval>(initialInterval);
  const [cover, setCover] = useState<File | null>(null);
  const [favicon, setFavicon] = useState<File | null>(null);
  const [previewLogo, setPreviewLogo] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (previewLogo) URL.revokeObjectURL(previewLogo);
    };
  }, [previewLogo]);

  const selectedPlan = plans.find((plan) => plan.slug === planSlug);
  const selectedPrice = selectedPlan ? planPrice(selectedPlan, interval) : null;
  const previewStyle = {
    "--preview-background": theme.background_color,
    "--preview-primary": theme.primary_color,
    "--preview-secondary": theme.secondary_color,
    "--preview-accent": theme.accent_color,
    "--preview-text": theme.text_color,
  } as CSSProperties;

  async function onCreateOrganization(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setBusy(true);
    setMessage("");
    try {
      const supabase = createClient();
      const { data: authData, error: authError } = await supabase.auth.getUser();
      if (authError) throw new Error(authError.message);
      if (!authData.user) throw new Error("Inicia sesión para continuar.");

      let logoUrl: string | null = null;
      if (logo) {
        const extension = imageTypes[logo.type];
        if (!extension || logo.size > 10 * 1024 * 1024) {
          throw new Error("El logo debe ser JPG, PNG o WebP y pesar máximo 10 MB.");
        }
        logoUrl = await uploadOrganizationImage(
          authData.user.id,
          crypto.randomUUID(),
          logo,
          "logo"
        );
      }

      const { data: organizationId, error } = await supabase.rpc("create_signup_organization", {
        p_name: name.trim(),
        p_type: type,
        p_description: String(formData.get("description") ?? "").trim() || null,
        p_email: String(formData.get("email") ?? "").trim() || null,
        p_phone: String(formData.get("phone") ?? "").trim() || null,
        p_website: String(formData.get("website") ?? "").trim() || null,
        p_logo_url: logoUrl,
      });
      if (error) {
        if (/uq_organization_name_normalized/i.test(error.message)) {
          throw new Error("Ya existe una organización con ese nombre. Prueba con otro.");
        }
        throw new Error(`No se pudo crear la organización: ${error.message}`);
      }
      if (!organizationId) {
        throw new Error("No se recibió la organización creada. Actualiza la página para reanudar.");
      }
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "No se pudo guardar la organización.");
    } finally {
      setBusy(false);
    }
  }

  async function onFinishOnboarding(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!organization) {
      setMessage("No encontramos tu organización. Actualiza la página para reanudar.");
      return;
    }
    if (!selectedPlan || planPrice(selectedPlan, interval) === null) {
      setMessage("Selecciona un plan disponible con precio para el periodo elegido.");
      return;
    }

    setBusy(true);
    setMessage("");
    try {
      const supabase = createClient();
      const { data: authData, error: authError } = await supabase.auth.getUser();
      if (authError) throw new Error(authError.message);
      if (!authData.user) throw new Error("Inicia sesión para continuar.");

      const coverUrl = cover
        ? await uploadOrganizationImage(authData.user.id, organization.id, cover, "cover")
        : theme.cover_url;
      const faviconUrl = favicon
        ? await uploadOrganizationImage(
            authData.user.id,
            organization.id,
            favicon,
            "favicon"
          )
        : theme.favicon_url;

      const { data: subscriptionId, error } = await supabase.rpc("finish_signup_onboarding", {
        p_organization_id: organization.id,
        p_primary_color: theme.primary_color,
        p_secondary_color: theme.secondary_color,
        p_accent_color: theme.accent_color,
        p_background_color: theme.background_color,
        p_text_color: theme.text_color,
        p_font_family: theme.font_family,
        p_favicon_url: faviconUrl,
        p_cover_url: coverUrl,
        p_language: theme.language,
        p_timezone: theme.timezone,
        p_plan_slug: planSlug,
        p_billing_interval: interval,
      });
      if (error) throw new Error(`No se pudo activar la prueba: ${error.message}`);
      if (!subscriptionId) {
        throw new Error("No se recibió la suscripción activada. Vuelve a intentar.");
      }
      router.push("/dashboard");
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "No se pudo terminar el registro.");
    } finally {
      setBusy(false);
    }
  }

  if (step === "organization") {
    return (
      <form onSubmit={onCreateOrganization} className="space-y-5">
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Nombre de la organización">
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              name="name"
              maxLength={150}
              required
              className="mt-2 w-full rounded-xl border border-[#1E4D3B]/15 px-4 py-3 font-normal outline-none focus:border-[#1E4D3B]"
            />
            <span className="mt-1 block text-xs font-normal text-[#1F2A24]/50">
              El nombre no puede repetirse, sin importar mayúsculas o espacios externos.
            </span>
          </Field>
          <Field label="Tipo de organización">
            <select
              value={type}
              onChange={(event) => setType(event.target.value)}
              className="mt-2 w-full rounded-xl border border-[#1E4D3B]/15 bg-white px-4 py-3 font-normal outline-none focus:border-[#1E4D3B]"
            >
              <option value="nutritionist">Nutriólogo/a</option>
              <option value="trainer">Entrenador/a</option>
              <option value="gym">Gimnasio</option>
              <option value="wellness_center">Centro de bienestar</option>
            </select>
          </Field>
          <Field label="Correo de contacto (opcional)">
            <input name="email" type="email" maxLength={150} className="mt-2 w-full rounded-xl border border-[#1E4D3B]/15 px-4 py-3 font-normal outline-none focus:border-[#1E4D3B]" />
          </Field>
          <Field label="Teléfono (opcional)">
            <input name="phone" maxLength={30} className="mt-2 w-full rounded-xl border border-[#1E4D3B]/15 px-4 py-3 font-normal outline-none focus:border-[#1E4D3B]" />
          </Field>
          <Field label="Sitio web (opcional)">
            <input name="website" type="url" maxLength={255} placeholder="https://" className="mt-2 w-full rounded-xl border border-[#1E4D3B]/15 px-4 py-3 font-normal outline-none focus:border-[#1E4D3B]" />
          </Field>
          <Field label="Logo oficial (opcional)">
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(event) => {
                const file = event.target.files?.[0] ?? null;
                setLogo(file);
                setPreviewLogo(file ? URL.createObjectURL(file) : null);
              }}
              className="mt-2 block w-full text-sm font-normal file:mr-3 file:rounded-full file:border-0 file:bg-[#E6F1F2] file:px-4 file:py-2 file:font-semibold file:text-[#1E4D3B]"
            />
            <span className="mt-1 block text-xs font-normal text-[#1F2A24]/50">
              Se guarda en Storage y su URL oficial en organization.logo_url.
            </span>
          </Field>
        </div>
        <Field label="Descripción (opcional)">
          <textarea
            name="description"
            rows={3}
            maxLength={2000}
            className="mt-2 w-full rounded-xl border border-[#1E4D3B]/15 px-4 py-3 font-normal outline-none focus:border-[#1E4D3B]"
          />
        </Field>
        {previewLogo && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={previewLogo} alt="Vista previa del logo" className="h-16 max-w-48 rounded-xl object-contain" />
        )}
        {message && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">{message}</p>}
        <Button disabled={busy} className="w-full">
          {busy ? "Guardando..." : "Guardar organización y continuar"}
        </Button>
      </form>
    );
  }

  return (
    <form onSubmit={onFinishOnboarding} className="space-y-8">
      <div className="rounded-2xl border border-[#1E4D3B]/10 bg-[#F6F1E7]/60 p-4">
        <p className="text-xs font-bold uppercase tracking-wider text-[#9A6A47]">Organización</p>
        <p className="mt-1 font-bold text-[#1E4D3B]">{organization?.name}</p>
        <p className="mt-1 text-sm text-[#1F2A24]/60">
          El logo oficial se administra en la organización; aquí personaliza su apariencia.
        </p>
      </div>

      <section>
        <h2 className="text-lg font-bold text-[#1E4D3B]">Colores de marca</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {colorOptions.map(([key, label]) => (
            <label key={key} className="flex items-center justify-between gap-4 rounded-xl border border-[#1E4D3B]/10 px-4 py-3 text-sm font-semibold">
              <span>{label}</span>
              <span className="flex items-center gap-3">
                <span className="font-mono text-xs font-normal text-[#1F2A24]/60">{theme[key]}</span>
                <input
                  type="color"
                  value={theme[key]}
                  aria-label={label}
                  onChange={(event) =>
                    setTheme((current) => ({ ...current, [key]: event.target.value }))
                  }
                  className="h-10 w-12 cursor-pointer rounded-lg border-0 bg-transparent p-0.5"
                />
              </span>
            </label>
          ))}
        </div>
        <div
          style={previewStyle}
          className="mt-5 rounded-2xl border border-black/5 p-5"
        >
          <div
            className="rounded-xl p-4"
            style={{
              backgroundColor: "var(--preview-background)",
              color: "var(--preview-text)",
            }}
          >
            <p className="text-xs font-bold uppercase tracking-wider opacity-60">Vista previa</p>
            <div className="mt-3 flex items-center justify-between gap-3">
              <div>
                <p className="font-bold">Tu espacio, tu identidad</p>
                <p className="mt-1 text-sm opacity-70">Así verán tus clientes la marca.</p>
              </div>
              <span
                className="rounded-full px-4 py-2 text-sm font-bold"
                style={{
                  backgroundColor: "var(--preview-primary)",
                  color: "var(--preview-secondary)",
                }}
              >
                Continuar
              </span>
            </div>
            <div className="mt-4 h-1.5 rounded-full" style={{ backgroundColor: "var(--preview-accent)" }} />
          </div>
        </div>
      </section>

      <section className="grid gap-5 sm:grid-cols-2">
        <Field label="Tipografía">
          <select
            value={theme.font_family}
            onChange={(event) => setTheme((current) => ({ ...current, font_family: event.target.value }))}
            className="mt-2 w-full rounded-xl border border-[#1E4D3B]/15 bg-white px-4 py-3 font-normal"
          >
            <option value="Inter">Inter</option>
            <option value="Geist">Geist</option>
            <option value="Arial">Arial</option>
          </select>
        </Field>
        <Field label="Idioma">
          <select
            value={theme.language}
            onChange={(event) => setTheme((current) => ({ ...current, language: event.target.value }))}
            className="mt-2 w-full rounded-xl border border-[#1E4D3B]/15 bg-white px-4 py-3 font-normal"
          >
            <option value="es">Español</option>
            <option value="en">English</option>
          </select>
        </Field>
        <Field label="Zona horaria">
          <select
            value={theme.timezone}
            onChange={(event) => setTheme((current) => ({ ...current, timezone: event.target.value }))}
            className="mt-2 w-full rounded-xl border border-[#1E4D3B]/15 bg-white px-4 py-3 font-normal"
          >
            <option value="America/Mexico_City">Ciudad de México</option>
            <option value="America/Tijuana">Tijuana</option>
            <option value="America/Cancun">Cancún</option>
            <option value="America/Monterrey">Monterrey</option>
            <option value="America/Bogota">Bogotá</option>
            <option value="America/Argentina/Buenos_Aires">Buenos Aires</option>
          </select>
        </Field>
        <Field label="Imagen de portada (opcional)">
          <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => setCover(event.target.files?.[0] ?? null)} className="mt-2 block w-full text-sm font-normal" />
        </Field>
        <Field label="Favicon (opcional)">
          <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => setFavicon(event.target.files?.[0] ?? null)} className="mt-2 block w-full text-sm font-normal" />
        </Field>
      </section>

      <section>
        <h2 className="text-lg font-bold text-[#1E4D3B]">Elige tu plan</h2>
        <p className="mt-1 text-sm text-[#1F2A24]/60">
          La prueba de 30 días comienza al finalizar este paso. No se activa antes.
        </p>
        {plansError ? (
          <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">
            No se pudieron cargar los planes: {plansError}
          </p>
        ) : plans.length === 0 ? (
          <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">
            No hay planes disponibles en este momento.
          </p>
        ) : (
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field label="Plan">
              <select
                value={planSlug}
                onChange={(event) => setPlanSlug(event.target.value)}
                className="mt-2 w-full rounded-xl border border-[#1E4D3B]/15 bg-white px-4 py-3 font-normal"
              >
                {plans.map((plan) => (
                  <option key={plan.id} value={plan.slug}>{plan.name}</option>
                ))}
              </select>
            </Field>
            <Field label="Periodicidad">
              <select
                value={interval}
                onChange={(event) => setInterval(event.target.value as BillingInterval)}
                className="mt-2 w-full rounded-xl border border-[#1E4D3B]/15 bg-white px-4 py-3 font-normal"
              >
                <option value="monthly">Mensual</option>
                <option value="yearly">Anual</option>
              </select>
            </Field>
            {selectedPlan && selectedPrice !== null && (
              <p className="text-sm text-[#1F2A24]/65 sm:col-span-2">
                Después de la prueba: {formatPlanPrice(selectedPrice, selectedPlan.currency)}{" "}
                {interval === "monthly" ? "al mes" : "al año"}.
              </p>
            )}
          </div>
        )}
      </section>

      {message && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">{message}</p>}
      <Button
        disabled={busy || plans.length === 0 || Boolean(plansError)}
        className="w-full"
      >
        {busy ? "Activando tu prueba..." : "Finalizar y comenzar mis 30 días"}
      </Button>
    </form>
  );
}

export function OnboardingHeading({ step }: { step: SignupStep }) {
  const stepNumber = step === "organization" ? 1 : 2;
  return (
    <div className="mb-7">
      <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#1E4D3B]/60">
        <span className="rounded-full bg-[#1E4D3B] px-2.5 py-1 text-white">{stepNumber}</span>
        Paso {stepNumber} de 2
      </div>
      <h1 className="mt-3 text-3xl font-bold text-[#1E4D3B]">
        {stepNumber === 1 ? "Crea tu organización" : "Personaliza tu espacio"}
      </h1>
      <p className="mt-2 text-sm leading-6 text-[#1F2A24]/65">
        Guardamos cada avance para que puedas cerrar sesión y retomarlo después.
      </p>
    </div>
  );
}
