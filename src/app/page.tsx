import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { AuthLinkNotice } from "@/features/authentication/components/auth-link-notice";
import { createClient } from "@/lib/supabase/server";

type SubscriptionPlan = {
  name: string;
  slug: string;
  description: string | null;
  price_monthly: number | null;
  price_yearly: number | null;
  currency: string | null;
  max_professionals: number | null;
  max_clients: number | null;
  features: Record<string, unknown> | null;
};

type PlanFeature = {
  key: string;
  label: string;
  value: string;
  included: boolean | null;
};

type DisplayPlan = {
  slug: string;
  name: string;
  description: string | null;
  monthlyPrice: string | null;
  yearlyPrice: string | null;
  annualSavings: string | null;
  features: PlanFeature[];
};

const featureLabels: Record<string, string> = {
  client_management: "Gestión de clientes",
  nutrition_plans: "Planes alimenticios",
  training_plans: "Rutinas de entrenamiento",
  progress_tracking: "Seguimiento del progreso",
  team_management: "Gestión de equipo",
  reports: "Reportes",
  messaging: "Mensajería",
};

function featureLabel(key: string): string {
  if (featureLabels[key]) return featureLabels[key];
  return key
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatPrice(
  amount: number | null,
  currency: string | null
): string | null {
  if (amount === null) return null;
  const currencyCode =
    currency && /^[A-Z]{3}$/.test(currency) ? currency : "MXN";
  return new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: currencyCode,
    maximumFractionDigits: 2,
  }).format(amount);
}

function formatFeatureValue(value: unknown): string {
  if (typeof value === "boolean") return value ? "Sí" : "No";
  if (typeof value === "number") return value.toLocaleString("es-MX");
  if (typeof value === "string") return value;
  return "—";
}

function normalizePlans(rows: SubscriptionPlan[]): DisplayPlan[] {
  return rows.map((plan) => {
    const monthlyPrice = formatPrice(plan.price_monthly, plan.currency);
    const yearlyPrice = formatPrice(plan.price_yearly, plan.currency);
    const savings =
      plan.price_monthly !== null &&
      plan.price_yearly !== null &&
      plan.price_monthly * 12 > plan.price_yearly
        ? formatPrice(
            plan.price_monthly * 12 - plan.price_yearly,
            plan.currency
          )
        : null;

    return {
      slug: plan.slug,
      name: plan.name,
      description: plan.description,
      monthlyPrice,
      yearlyPrice,
      annualSavings: savings,
      features: [
        {
          key: "max_professionals",
          label: "Profesionales",
          value: formatFeatureValue(plan.max_professionals),
          included: null,
        },
        {
          key: "max_clients",
          label: "Clientes",
          value: formatFeatureValue(plan.max_clients),
          included: null,
        },
        ...Object.entries(plan.features ?? {}).map(([key, value]) => ({
          key,
          label: featureLabel(key),
          value: formatFeatureValue(value),
          included: typeof value === "boolean" ? value : null,
        })),
      ],
    };
  });
}

const benefits = [
  {
    number: "01",
    title: "Nutrición con intención",
    description:
      "Diseña y comparte planes alimenticios claros, pensados para cada persona.",
    icon: "01",
  },
  {
    number: "02",
    title: "Entrenamientos que avanzan",
    description:
      "Organiza rutinas, ejercicios y progresiones sin perder de vista el objetivo.",
    icon: "02",
  },
  {
    number: "03",
    title: "Progreso que se nota",
    description:
      "Ten la evolución de tus asesorados en un solo lugar y acompaña cada logro.",
    icon: "03",
  },
];

async function HomeContent() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("subscription_plan")
    .select(
      "name,slug,description,price_monthly,price_yearly,currency,max_professionals,max_clients,features"
    )
    .eq("is_active", true)
    .order("price_monthly", { ascending: true });

  if (error) {
    console.error("No se pudieron cargar los planes de suscripción:", error);
  }

  const plans = normalizePlans((data ?? []) as SubscriptionPlan[]);
  const comparisonFeatures = Array.from(
    new Set(
      plans.flatMap((plan) =>
        plan.features
          .filter(
            (feature) =>
              feature.key !== "max_professionals" &&
              feature.key !== "max_clients"
          )
          .map((feature) => feature.label)
      )
    )
  );

  return (
    <main className="min-h-screen overflow-hidden bg-[#F6F1E7] text-[#1F2A24]">
      <AuthLinkNotice />
      <header className="sticky top-0 z-50 border-b border-[#1E4D3B]/10 bg-[#F6F1E7]/95 backdrop-blur-xl">
        <nav
          aria-label="Navegación principal"
          className="mx-auto flex max-w-7xl items-center justify-between px-5 py-3 sm:px-8 lg:px-10"
        >
          <Link
            href="/"
            aria-label="Nutria, inicio"
            className="flex items-center gap-2"
          >
            <Image
              src="/images/symbol.svg"
              alt=""
              width={42}
              height={42}
              priority
            />
            <span className="text-2xl font-bold tracking-tight text-[#1E4D3B]">
              nutria
            </span>
          </Link>

          <div className="hidden items-center gap-8 text-sm font-medium text-[#1F2A24]/70 md:flex">
            <a href="#producto" className="transition hover:text-[#1E4D3B]">
              La plataforma
            </a>
            <a href="#planes" className="transition hover:text-[#1E4D3B]">
              Planes
            </a>
            <a href="#comparativa" className="transition hover:text-[#1E4D3B]">
              Comparar
            </a>
          </div>

          <div className="flex items-center gap-3">
            <a
              href="/login"
              className="hidden rounded-full px-4 py-2.5 text-sm font-semibold text-[#1E4D3B] transition hover:bg-[#E6F1F2] sm:inline-flex"
            >
              Iniciar sesión
            </a>
            <a
              href="/register?trial=30-days"
              className="rounded-full bg-[#1E4D3B] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#163c2e] sm:px-5"
            >
              Prueba gratis
            </a>
          </div>
        </nav>
      </header>

      <section className="relative isolate">
        <div className="pointer-events-none absolute -right-36 -top-20 -z-10 h-[30rem] w-[30rem] rounded-full bg-[#7DBA3C]/15 blur-3xl" />
        <div className="pointer-events-none absolute -left-48 top-72 -z-10 h-[28rem] w-[28rem] rounded-full bg-[#E6F1F2] blur-3xl" />

        <div className="mx-auto grid max-w-7xl items-center gap-14 px-5 pb-20 pt-16 sm:px-8 sm:pt-24 lg:grid-cols-[1.05fr_0.95fr] lg:px-10 lg:pb-28 lg:pt-24">
          <div className="max-w-2xl">
            <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-[#7DBA3C]/40 bg-white/70 px-4 py-2 text-sm font-semibold text-[#1E4D3B] shadow-sm">
              <span className="h-2 w-2 rounded-full bg-[#7DBA3C]" />
              Para nutriólogos, entrenadores y gimnasios
            </div>

            <h1 className="text-5xl font-bold leading-[1.08] tracking-[-0.045em] text-[#1E4D3B] sm:text-6xl lg:text-7xl">
              Tu talento
              <br />
              merece un
              <br />
              <span className="relative inline-block text-[#7DBA3C]">
                mejor espacio.
                <svg
                  aria-hidden="true"
                  className="absolute -bottom-2 left-0 w-full"
                  viewBox="0 0 310 14"
                  fill="none"
                >
                  <path
                    d="M4 10C83 3 202 2 306 8"
                    stroke="#9A6A47"
                    strokeWidth="5"
                    strokeLinecap="round"
                  />
                </svg>
              </span>
            </h1>

            <p className="mt-8 max-w-xl text-lg leading-8 text-[#1F2A24]/70 sm:text-xl">
              Nutria reúne asesorías, alimentación, entrenamiento y seguimiento
              para que dediques menos tiempo a organizar y más a transformar.
            </p>

            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              <a
                href="/register?trial=30-days"
                className="group inline-flex items-center justify-center gap-3 rounded-full bg-[#1E4D3B] px-7 py-4 font-semibold text-white shadow-xl shadow-[#1E4D3B]/15 transition hover:-translate-y-0.5 hover:bg-[#163c2e]"
              >
                Prueba gratis 30 días
                <span aria-hidden="true" className="text-lg transition group-hover:translate-x-1">
                  →
                </span>
              </a>
              <a
                href="#planes"
                className="inline-flex items-center justify-center rounded-full border border-[#1E4D3B]/20 bg-white/60 px-7 py-4 font-semibold text-[#1E4D3B] transition hover:bg-white"
              >
                Encuentra tu plan
              </a>
            </div>

            <p className="mt-5 text-sm text-[#1F2A24]/55">
              Un mes para probar otra forma de acompañar. Sin complicaciones.
            </p>

            <div className="mt-10 flex flex-wrap gap-x-6 gap-y-3 border-t border-[#1E4D3B]/10 pt-6 text-sm font-medium text-[#1E4D3B]/75">
              <span className="inline-flex items-center gap-2">
                <span className="text-[#7DBA3C]">✳</span> Nutrición
              </span>
              <span className="inline-flex items-center gap-2">
                <span className="text-[#7DBA3C]">✳</span> Entrenamiento
              </span>
              <span className="inline-flex items-center gap-2">
                <span className="text-[#7DBA3C]">✳</span> Seguimiento
              </span>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-xl">
            <div className="absolute -right-5 top-6 h-24 w-24 rounded-full bg-[#9A6A47]/15 blur-2xl" />
            <div className="absolute -bottom-8 -left-8 h-40 w-40 rounded-full bg-[#7DBA3C]/20 blur-3xl" />

            <div className="relative rotate-1 rounded-[2rem] border border-white bg-white/90 p-4 shadow-[0_28px_90px_-32px_rgba(30,77,59,0.35)] sm:p-6">
              <div className="flex items-center justify-between border-b border-[#1E4D3B]/10 pb-5">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#E6F1F2]">
                    <Image
                      src="/images/symbol.svg"
                      alt=""
                      width={27}
                      height={27}
                    />
                  </div>
                  <div>
                    <p className="text-xs font-medium text-[#1F2A24]/50">
                      TU ESPACIO DE TRABAJO
                    </p>
                    <p className="font-bold text-[#1E4D3B]">Una mirada, todo en orden</p>
                  </div>
                </div>
                <span className="rounded-full bg-[#F6F1E7] px-3 py-1.5 text-xs font-semibold text-[#9A6A47]">
                  Nutria
                </span>
              </div>

              <div className="grid gap-3 py-5 sm:grid-cols-2">
                <div className="rounded-2xl bg-[#E6F1F2] p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wide text-[#1E4D3B]/60">
                      Nutrición
                    </span>
                    <span className="text-[#7DBA3C]">✳</span>
                  </div>
                  <p className="mt-5 text-lg font-bold text-[#1E4D3B]">
                    Planes a la medida
                  </p>
                  <p className="mt-1 text-xs text-[#1F2A24]/55">
                    Hábitos que sí se sostienen
                  </p>
                  <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white">
                    <div className="h-full w-4/5 rounded-full bg-[#7DBA3C]" />
                  </div>
                </div>

                <div className="rounded-2xl bg-[#F6F1E7] p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wide text-[#1E4D3B]/60">
                      Entrenamiento
                    </span>
                    <span className="text-[#9A6A47]">↗</span>
                  </div>
                  <p className="mt-5 text-lg font-bold text-[#1E4D3B]">
                    Rutinas organizadas
                  </p>
                  <p className="mt-1 text-xs text-[#1F2A24]/55">
                    Cada sesión con un propósito
                  </p>
                  <div className="mt-4 flex gap-1">
                    {[1, 2, 3, 4, 5, 6, 7].map((day, index) => (
                      <span
                        key={day}
                        className={`h-1.5 flex-1 rounded-full ${
                          index < 5 ? "bg-[#9A6A47]" : "bg-[#9A6A47]/20"
                        }`}
                      />
                    ))}
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-[#1E4D3B]/10 p-4">
                <div className="mb-3 flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-[#1F2A24]/45">
                      Acompañamiento
                    </p>
                    <p className="mt-1 font-bold text-[#1E4D3B]">
                      El progreso vive en los detalles
                    </p>
                  </div>
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#7DBA3C]/15 text-lg text-[#1E4D3B]">
                    +
                  </div>
                </div>
                <div className="flex items-center gap-3 rounded-xl bg-[#F6F1E7]/70 px-3 py-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#9A6A47]/15 text-sm font-bold text-[#9A6A47]">
                    ✓
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-[#1F2A24]">
                      Objetivos, planes y avances
                    </p>
                    <p className="text-xs text-[#1F2A24]/50">
                      Conectados en un mismo lugar
                    </p>
                  </div>
                  <span className="ml-auto text-xs font-semibold text-[#7DBA3C]">
                    En camino
                  </span>
                </div>
              </div>
            </div>
            <div className="absolute -bottom-7 right-2 rounded-2xl border border-white bg-white px-4 py-3 shadow-lg sm:right-[-1.5rem]">
              <p className="text-xs font-medium text-[#1F2A24]/55">
                Para cuidar de quienes confían en ti
              </p>
              <p className="mt-0.5 text-sm font-bold text-[#1E4D3B]">
                Crece a tu manera <span className="text-[#7DBA3C]">✳</span>
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="border-y border-[#1E4D3B]/10 bg-white/65 py-6">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-x-10 gap-y-3 px-5 text-center text-sm font-semibold text-[#1E4D3B]/75 sm:px-8 lg:justify-between lg:px-10">
          <span>Una plataforma</span>
          <span className="hidden text-[#9A6A47]/50 sm:inline">✳</span>
          <span>Todo tu acompañamiento</span>
          <span className="hidden text-[#9A6A47]/50 sm:inline">✳</span>
          <span>Más espacio para crecer</span>
        </div>
      </section>

      <section id="producto" className="scroll-mt-24 py-20 sm:py-28">
        <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
          <div className="max-w-2xl">
            <p className="text-sm font-bold uppercase tracking-[0.18em] text-[#9A6A47]">
              Tu trabajo, en armonía
            </p>
            <h2 className="mt-4 text-4xl font-bold tracking-tight text-[#1E4D3B] sm:text-5xl">
              Menos pestañas.
              <br />
              <span className="text-[#7DBA3C]">Más acompañamiento.</span>
            </h2>
            <p className="mt-5 text-lg leading-8 text-[#1F2A24]/65">
              Lo que hoy vive repartido puede estar conectado: desde el primer
              objetivo hasta cada avance de tus asesorados.
            </p>
          </div>

          <div className="mt-12 grid gap-4 md:grid-cols-3">
            {benefits.map((benefit, index) => (
              <article
                key={benefit.number}
                className={`group rounded-[1.75rem] p-7 transition hover:-translate-y-1 ${
                  index === 1
                    ? "bg-[#1E4D3B] text-white shadow-xl shadow-[#1E4D3B]/10"
                    : "border border-[#1E4D3B]/10 bg-white/75 text-[#1F2A24]"
                }`}
              >
                <div className="flex items-start justify-between">
                  <span
                    className={`text-sm font-bold tracking-widest ${
                      index === 1 ? "text-[#7DBA3C]" : "text-[#9A6A47]"
                    }`}
                  >
                    {benefit.number}
                  </span>
                  <span
                    aria-hidden="true"
                    className={`flex h-11 w-11 items-center justify-center rounded-full text-sm font-bold ${
                      index === 1
                        ? "bg-white/10 text-[#7DBA3C]"
                        : "bg-[#E6F1F2] text-[#1E4D3B]"
                    }`}
                  >
                    {benefit.icon}
                  </span>
                </div>
                <h3
                  className={`mt-9 text-xl font-bold ${
                    index === 1 ? "text-white" : "text-[#1E4D3B]"
                  }`}
                >
                  {benefit.title}
                </h3>
                <p
                  className={`mt-3 leading-7 ${
                    index === 1 ? "text-white/70" : "text-[#1F2A24]/65"
                  }`}
                >
                  {benefit.description}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section
        id="planes"
        className="scroll-mt-24 bg-[#E6F1F2] py-20 sm:py-28"
      >
        <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-sm font-bold uppercase tracking-[0.18em] text-[#9A6A47]">
              Elige tu ritmo
            </p>
            <h2 className="mt-4 text-4xl font-bold tracking-tight text-[#1E4D3B] sm:text-5xl">
              Planes para hacer
              <br className="hidden sm:block" /> crecer tu práctica.
            </h2>
            <p className="mt-5 text-lg leading-8 text-[#1F2A24]/65">
              Encuentra el espacio que necesitas hoy y crece cuando estés listo.
            </p>
          </div>

          {error ? (
            <div
              role="status"
              className="mx-auto mt-12 max-w-2xl rounded-3xl border border-[#9A6A47]/25 bg-white p-8 text-center shadow-sm"
            >
              <p className="text-lg font-bold text-[#1E4D3B]">
                No pudimos cargar los planes por ahora.
              </p>
              <p className="mt-2 text-[#1F2A24]/65">
                Puedes iniciar tu prueba gratis mientras volvemos a estar disponibles.
              </p>
              <a
                href="/register?trial=30-days"
                className="mt-6 inline-flex rounded-full bg-[#1E4D3B] px-6 py-3 font-semibold text-white transition hover:bg-[#163c2e]"
              >
                Prueba gratis 30 días
              </a>
            </div>
          ) : plans.length === 0 ? (
            <div className="mx-auto mt-12 max-w-2xl rounded-3xl border border-[#1E4D3B]/10 bg-white p-8 text-center shadow-sm sm:p-12">
              <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#7DBA3C]/15 text-2xl text-[#1E4D3B]">
                ✳
              </span>
              <h3 className="mt-5 text-xl font-bold text-[#1E4D3B]">
                Los planes no están disponibles por ahora.
              </h3>
              <p className="mt-2 leading-7 text-[#1F2A24]/65">
                Inténtalo más tarde o comienza tu prueba gratis mientras tanto.
              </p>
              <a
                href="/register?trial=30-days"
                className="mt-6 inline-flex rounded-full bg-[#1E4D3B] px-6 py-3 font-semibold text-white transition hover:bg-[#163c2e]"
              >
                Empieza con 30 días gratis
              </a>
            </div>
          ) : (
            <div className="mt-12 grid items-stretch gap-5 md:grid-cols-2 xl:grid-cols-3">
              {plans.map((plan) => (
                <article
                  key={plan.slug}
                  className="flex flex-col rounded-[1.75rem] border border-[#1E4D3B]/10 bg-white p-7 text-[#1F2A24] shadow-lg shadow-[#1E4D3B]/5"
                >
                  <h3 className="text-2xl font-bold text-[#1E4D3B]">
                    {plan.name}
                  </h3>
                  {plan.description && (
                    <p className="mt-3 min-h-14 leading-6 text-[#1F2A24]/60">
                      {plan.description}
                    </p>
                  )}
                  <div className="mt-7 flex items-baseline gap-2">
                    <span className="text-4xl font-bold tracking-tight text-[#1E4D3B]">
                      {plan.monthlyPrice ?? plan.yearlyPrice ?? "Precio no disponible"}
                    </span>
                    {(plan.monthlyPrice || plan.yearlyPrice) && (
                      <span className="text-sm text-[#1F2A24]/50">
                        / {plan.monthlyPrice ? "mes" : "año"}
                      </span>
                    )}
                  </div>
                  {plan.monthlyPrice && plan.yearlyPrice && (
                    <div className="mt-2 text-sm text-[#1F2A24]/60">
                      <p>{plan.yearlyPrice} al año</p>
                      {plan.annualSavings && (
                        <p className="mt-1 font-semibold text-[#1E4D3B]">
                          Ahorras {plan.annualSavings} frente al pago mensual.
                        </p>
                      )}
                    </div>
                  )}
                  <ul className="mt-7 flex-1 space-y-3 border-t border-[#1E4D3B]/10 pt-6">
                    {plan.features.map((feature) => (
                      <li
                        key={feature.key}
                        className="flex items-start gap-3 text-sm text-[#1F2A24]/75"
                      >
                        <span
                          aria-hidden="true"
                          className={`mt-0.5 font-bold ${
                            feature.included === false
                              ? "text-[#9A6A47]"
                              : "text-[#7DBA3C]"
                          }`}
                        >
                          {feature.included === false ? "−" : "✓"}
                        </span>
                        <span>
                          {feature.included === false
                            ? `No incluye ${feature.label}`
                            : feature.included === true
                              ? feature.label
                              : `${feature.label}: ${feature.value}`}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <a
                    href={`/register?plan=${encodeURIComponent(plan.slug)}`}
                    className="mt-8 inline-flex w-full items-center justify-center rounded-full bg-[#1E4D3B] px-5 py-3.5 text-sm font-bold text-white transition hover:bg-[#163c2e]"
                  >
                    Quiero este plan
                  </a>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      <section id="comparativa" className="scroll-mt-24 py-20 sm:py-28">
        <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
          <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
            <div>
              <p className="text-sm font-bold uppercase tracking-[0.18em] text-[#9A6A47]">
                Sin letras chiquitas
              </p>
              <h2 className="mt-4 text-4xl font-bold tracking-tight text-[#1E4D3B] sm:text-5xl">
                Compara con calma.
              </h2>
            </div>
            <p className="max-w-md leading-7 text-[#1F2A24]/65">
              Mira qué incluye cada opción y elige la que acompaña mejor tu
              manera de trabajar.
            </p>
          </div>

          {plans.length > 0 ? (
            <div className="mt-10 overflow-x-auto rounded-3xl border border-[#1E4D3B]/10 bg-white shadow-sm">
              <table className="w-full min-w-[640px] border-collapse text-left">
                <thead>
                  <tr className="bg-[#1E4D3B] text-white">
                    <th
                      scope="col"
                      className="min-w-52 rounded-tl-3xl px-6 py-5 text-sm font-semibold"
                    >
                      Lo que incluye
                    </th>
                    {plans.map((plan, index) => (
                      <th
                        key={plan.slug}
                        scope="col"
                        className={`min-w-40 px-6 py-5 text-sm font-semibold ${
                          index === plans.length - 1 ? "rounded-tr-3xl" : ""
                        }`}
                      >
                        {plan.name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E4D3B]/10">
                  <tr className="bg-[#E6F1F2]/60">
                    <th scope="row" className="px-6 py-4 text-sm font-semibold">
                      Precio mensual
                    </th>
                    {plans.map((plan) => (
                      <td
                        key={plan.slug}
                        className="px-6 py-4 text-sm font-bold text-[#1E4D3B]"
                      >
                        {plan.monthlyPrice ?? "—"}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <th scope="row" className="px-6 py-4 text-sm font-medium">
                      Precio anual
                    </th>
                    {plans.map((plan) => (
                      <td
                        key={plan.slug}
                        className="px-6 py-4 text-sm text-[#1F2A24]/70"
                      >
                        {plan.yearlyPrice ?? "—"}
                      </td>
                    ))}
                  </tr>
                  <tr className="bg-[#F6F1E7]/55">
                    <th scope="row" className="px-6 py-4 text-sm font-medium">
                      Profesionales incluidos
                    </th>
                    {plans.map((plan) => (
                      <td
                        key={plan.slug}
                        className="px-6 py-4 text-sm text-[#1F2A24]/70"
                      >
                        {plan.features.find(
                          (feature) => feature.key === "max_professionals"
                        )?.value ?? "—"}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <th scope="row" className="px-6 py-4 text-sm font-medium">
                      Clientes incluidos
                    </th>
                    {plans.map((plan) => (
                      <td
                        key={plan.slug}
                        className="px-6 py-4 text-sm text-[#1F2A24]/70"
                      >
                        {plan.features.find(
                          (feature) => feature.key === "max_clients"
                        )?.value ?? "—"}
                      </td>
                    ))}
                  </tr>
                  {comparisonFeatures.map((label, index) => (
                    <tr
                      key={label}
                      className={index % 2 === 0 ? "bg-[#F6F1E7]/55" : ""}
                    >
                      <th
                        scope="row"
                        className="px-6 py-4 text-sm font-medium"
                      >
                        {label}
                      </th>
                      {plans.map((plan) => {
                        const feature = plan.features.find(
                          (item) => item.label === label
                        );
                        return (
                          <td
                            key={plan.slug}
                            className="px-6 py-4 text-sm text-[#1F2A24]/70"
                          >
                            {feature?.included !== null &&
                            feature?.included !== undefined ? (
                              <span
                                aria-label={
                                  feature.included ? "Incluido" : "No incluido"
                                }
                                className={`font-bold ${
                                  feature.included
                                    ? "text-[#1E4D3B]"
                                    : "text-[#9A6A47]"
                                }`}
                              >
                                {feature.included ? "Sí" : "No"}
                              </span>
                            ) : (
                              feature?.value ?? "—"
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="mt-10 rounded-3xl border border-dashed border-[#1E4D3B]/20 bg-white/70 px-6 py-10 text-center">
              <p className="font-semibold text-[#1E4D3B]">
                La comparativa aparecerá aquí cuando haya planes publicados.
              </p>
            </div>
          )}

          <p className="mt-4 text-xs text-[#1F2A24]/45">
            Los detalles mostrados corresponden a la información disponible de cada plan.
          </p>
        </div>
      </section>

      <section id="nosotros" className="px-5 pb-20 sm:px-8 sm:pb-28 lg:px-10">
        <div className="mx-auto max-w-7xl overflow-hidden rounded-[2rem] bg-[#1E4D3B] px-7 py-12 text-center text-white sm:px-12 sm:py-16">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-white/10 text-2xl text-[#7DBA3C]">
            ✳
          </span>
          <p className="mt-5 text-sm font-bold uppercase tracking-[0.18em] text-[#7DBA3C]">
            Tu siguiente paso empieza aquí
          </p>
          <h2 className="mx-auto mt-4 max-w-2xl text-3xl font-bold tracking-tight sm:text-5xl">
            Haz espacio para lo que mejor sabes hacer.
          </h2>
          <p className="mx-auto mt-5 max-w-xl leading-7 text-white/70">
            Prueba Nutria durante 30 días y descubre lo que cambia cuando todo
            tu trabajo por fin está en un mismo lugar.
          </p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <a
              href="/register?trial=30-days"
              className="inline-flex items-center justify-center rounded-full bg-[#7DBA3C] px-7 py-3.5 font-bold text-[#1F2A24] transition hover:bg-[#91cb52]"
            >
              Prueba gratis 30 días
            </a>
            <a
              href="#planes"
              className="inline-flex items-center justify-center rounded-full border border-white/25 px-7 py-3.5 font-semibold text-white transition hover:bg-white/10"
            >
              Quiero contratar el servicio
            </a>
          </div>
        </div>
      </section>

      <footer className="border-t border-[#1E4D3B]/10 py-7">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-5 text-sm text-[#1F2A24]/55 sm:flex-row sm:px-8 lg:px-10">
          <Link href="/" className="flex items-center gap-2 font-bold text-[#1E4D3B]">
            <Image src="/images/symbol.svg" alt="" width={24} height={24} />
            nutria
          </Link>
          <p>Un espacio para cuidar de quienes confían en ti.</p>
          <a href="/login" className="font-semibold text-[#1E4D3B] hover:underline">
            Iniciar sesión
          </a>
        </div>
      </footer>
    </main>
  );
}

export default function Home() {
  return (
    <Suspense
      fallback={
        <main
          aria-busy="true"
          className="min-h-screen bg-[#F6F1E7] text-[#1F2A24]"
        >
          <header className="border-b border-[#1E4D3B]/10">
            <nav className="mx-auto flex max-w-7xl items-center justify-between px-5 py-3 sm:px-8 lg:px-10">
              <Link
                href="/"
                aria-label="Nutria, inicio"
                className="flex items-center gap-2"
              >
                <Image
                  src="/images/symbol.svg"
                  alt=""
                  width={42}
                  height={42}
                  priority
                />
                <span className="text-2xl font-bold tracking-tight text-[#1E4D3B]">
                  nutria
                </span>
              </Link>
              <span className="rounded-full bg-[#1E4D3B] px-4 py-2.5 text-sm font-semibold text-white">
                Un espacio para crecer
              </span>
            </nav>
          </header>
          <section className="mx-auto flex min-h-[70vh] max-w-7xl flex-col items-center justify-center px-5 text-center sm:px-8">
            <Image
              src="/images/symbol.svg"
              alt=""
              width={64}
              height={64}
              priority
            />
            <p className="mt-6 text-sm font-bold uppercase tracking-[0.18em] text-[#9A6A47]">
              Nutria
            </p>
            <h1 className="mt-3 max-w-2xl text-4xl font-bold tracking-tight text-[#1E4D3B] sm:text-5xl">
              Tu talento merece un mejor espacio.
            </h1>
            <p
              role="status"
              className="mt-5 inline-flex items-center gap-3 text-[#1F2A24]/65"
            >
              <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-[#7DBA3C]" />
              Estamos preparando tu espacio...
            </p>
          </section>
        </main>
      }
    >
      <HomeContent />
    </Suspense>
  );
}
