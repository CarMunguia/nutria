import Link from "next/link";
import type { ClientTheme } from "@/features/clients/types";

type Props = {
  organization: {
    id: string;
    name: string;
    logo_url: string | null;
  };
  theme: ClientTheme;
  section: "clients" | "team" | "foods";
  title: string;
  description: string;
  children: React.ReactNode;
};

export function OrganizationWorkspaceShell({
  organization,
  theme,
  section,
  title,
  description,
  children,
}: Props) {
  const fontFamily =
    theme.font_family === "Geist"
      ? "var(--font-geist-sans), Arial, sans-serif"
      : theme.font_family === "Arial"
        ? "Arial, Helvetica, sans-serif"
        : "Inter, Arial, sans-serif";

  return (
    <main
      className="min-h-screen px-4 py-5 sm:px-7 sm:py-8"
      style={{
        backgroundColor: theme.background_color,
        color: theme.text_color,
        fontFamily,
      }}
    >
      <div className="mx-auto max-w-7xl">
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-white px-4 py-3 shadow-sm sm:px-6">
          <Link href="/dashboard" className="flex min-w-0 items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={organization.logo_url || "/images/symbol.svg"}
              alt=""
              className="h-10 w-10 rounded-xl object-contain"
            />
            <span className="min-w-0">
              <span className="block truncate text-sm font-bold" style={{ color: theme.primary_color }}>
                {organization.name}
              </span>
              <span className="block text-xs opacity-60">Espacio de trabajo</span>
            </span>
          </Link>
          <nav aria-label="Navegación principal" className="flex items-center gap-2 text-sm">
            <Link
              href="/dashboard"
              className="rounded-full px-3 py-2 font-semibold transition hover:bg-black/5"
            >
              Resumen
            </Link>
            <Link
              href="/dashboard/clients"
              aria-current={section === "clients" ? "page" : undefined}
              className={`rounded-full px-3 py-2 font-semibold transition ${
                section === "clients" ? "text-white" : "hover:bg-black/5"
              }`}
              style={section === "clients" ? { backgroundColor: theme.primary_color } : undefined}
            >
              Asesorados
            </Link>
            <Link
              href="/dashboard/team"
              aria-current={section === "team" ? "page" : undefined}
              className={`rounded-full px-3 py-2 font-semibold transition ${
                section === "team" ? "text-white" : "hover:bg-black/5"
              }`}
              style={section === "team" ? { backgroundColor: theme.primary_color } : undefined}
            >
              Profesionales
            </Link>
            <Link
              href="/dashboard/foods"
              aria-current={section === "foods" ? "page" : undefined}
              className={`rounded-full px-3 py-2 font-semibold transition ${
                section === "foods" ? "text-white" : "hover:bg-black/5"
              }`}
              style={section === "foods" ? { backgroundColor: theme.primary_color } : undefined}
            >
              Alimentos
            </Link>
          </nav>
        </header>

        <section className="mt-8">
          <p className="text-xs font-bold uppercase tracking-[0.18em]" style={{ color: theme.accent_color }}>
            Nutria · {section === "team" ? "Gestión de profesionales" : "Gestión de asesorados"}
          </p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl" style={{ color: theme.primary_color }}>
            {title}
          </h1>
          <p className="mt-2 max-w-3xl text-sm leading-6 opacity-70 sm:text-base">
            {description}
          </p>
        </section>

        <div className="mt-7">{children}</div>
      </div>
    </main>
  );
}
