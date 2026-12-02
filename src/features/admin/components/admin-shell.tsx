"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Props = {
  userName: string;
  email: string;
  avatarUrl: string | null;
  children: React.ReactNode;
};

const menu = [
  { label: "Dashboard", href: "/admin/dashboard", group: "GENERAL" },
  { label: "Usuarios", href: "/admin/users", group: "GESTIÓN DE USUARIOS" },
  { label: "Organizaciones", href: "/admin/organizations", group: "GESTIÓN DE USUARIOS" },
  { label: "Suscripciones", href: "/admin/subscriptions", group: "COMERCIAL" },
  { label: "Planes", href: "/admin/subscriptions#plans", group: "COMERCIAL" },
  { label: "Alimentos", href: "/admin/foods", group: "BIBLIOTECAS" },
  { label: "Ejercicios", href: "/admin/exercises", group: "BIBLIOTECAS" },
  { label: "Categorías", href: "/admin/categories", group: "BIBLIOTECAS" },
  { label: "Administradores", href: "/admin/administrators", group: "SISTEMA" },
];

function sectionTitle(pathname: string) {
  if (pathname.startsWith("/admin/users")) return "Usuarios";
  if (pathname.startsWith("/admin/organizations")) return "Organizaciones";
  if (pathname.startsWith("/admin/subscriptions")) return "Suscripciones";
  if (pathname.startsWith("/admin/foods")) return "Alimentos";
  if (pathname.startsWith("/admin/exercises")) return "Ejercicios";
  if (pathname.startsWith("/admin/categories")) return "Categorías";
  if (pathname.startsWith("/admin/administrators")) return "Administradores";
  return "Dashboard";
}

export function AdminShell({ userName, email, avatarUrl, children }: Props) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  async function signOut() {
    setSigningOut(true);
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/admin/login");
    router.refresh();
  }

  const groups = ["GENERAL", "GESTIÓN DE USUARIOS", "COMERCIAL", "BIBLIOTECAS", "SISTEMA"];

  return (
    <main className="min-h-screen bg-[#F6F1E7] text-[#1F2A24]">
      {mobileOpen && (
        <button
          type="button"
          aria-label="Cerrar menú"
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 z-[25] bg-[#1F2A24]/20 backdrop-blur-sm lg:hidden"
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-30 flex w-[272px] flex-col border-r border-[#1E4D3B]/10 bg-white transition-all ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        } lg:translate-x-0 ${
          collapsed ? "lg:w-[82px]" : "lg:w-[272px]"
        }`}
      >
        <div className="flex h-20 items-center justify-between px-5">
          <Link href="/admin/dashboard" className="flex items-center gap-3 overflow-hidden">
            <Image src="/images/symbol.svg" alt="" width={44} height={44} className="h-11 w-11 shrink-0" />
            {!collapsed && (
              <span>
                <span className="block text-xl font-bold tracking-tight text-[#1E4D3B]">nutria</span>
                <span className="block text-[10px] font-bold tracking-[0.18em] text-[#9A6A47]">ADMIN</span>
              </span>
            )}
          </Link>
          <button
            type="button"
            onClick={() => setCollapsed((current) => !current)}
            className="hidden h-9 w-9 items-center justify-center rounded-xl border border-[#1E4D3B]/10 text-[#1E4D3B] lg:flex"
            aria-label={collapsed ? "Expandir sidebar" : "Contraer sidebar"}
          >
            {collapsed ? "›" : "‹"}
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-3" aria-label="Administración">
          {groups.map((group) => (
            <div key={group} className="mb-5">
              {!collapsed && (
                <p className="px-3 pb-2 text-[10px] font-bold tracking-[0.16em] text-[#1F2A24]/40">
                  {group}
                </p>
              )}
              {menu.filter((item) => item.group === group).map((item) => {
                const active = pathname === item.href.split("#")[0];
                return (
                  <Link
                    key={item.label}
                    href={item.href}
                    title={collapsed ? item.label : undefined}
                    className={`mb-1 flex h-11 items-center rounded-xl px-3 text-sm font-semibold transition ${
                      active
                        ? "bg-[#1E4D3B] text-white"
                        : "text-[#1F2A24]/70 hover:bg-[#F6F1E7] hover:text-[#1E4D3B]"
                    } ${collapsed ? "justify-center" : "gap-3"}`}
                  >
                    <span className="h-2 w-2 shrink-0 rounded-full border border-current" />
                    {!collapsed && item.label}
                  </Link>
                );
              })}
              {group === "SISTEMA" && (
                <span
                  title={collapsed ? "Auditoría (próximamente)" : undefined}
                  className={`mb-1 flex h-11 items-center rounded-xl px-3 text-sm font-semibold text-[#1F2A24]/35 ${
                    collapsed ? "justify-center" : "gap-3"
                  }`}
                >
                  <span className="h-2 w-2 shrink-0 rounded-full border border-current" />
                  {!collapsed && "Auditoría"}
                </span>
              )}
            </div>
          ))}
        </nav>

        <div className="border-t border-[#1E4D3B]/10 p-3">
          <div className={`flex items-center ${collapsed ? "justify-center" : "gap-3"} rounded-xl p-2`}>
            {avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={avatarUrl} alt="" className="h-10 w-10 rounded-full object-cover" />
            ) : (
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#E6F1F2] text-sm font-bold text-[#1E4D3B]">
                {userName.slice(0, 2).toUpperCase()}
              </span>
            )}
            {!collapsed && (
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-bold">{userName}</span>
                <span className="block truncate text-xs text-[#1F2A24]/50">{email}</span>
              </span>
            )}
          </div>
          <button
            type="button"
            disabled={signingOut}
            onClick={signOut}
            className={`mt-2 h-10 w-full rounded-xl text-sm font-bold text-[#9A6A47] hover:bg-[#F6F1E7] ${
              collapsed ? "px-0" : "px-3 text-left"
            }`}
          >
            {signingOut ? "..." : collapsed ? "↪" : "Cerrar sesión"}
          </button>
        </div>
      </aside>

      <div className={`min-h-screen transition-[padding] ${collapsed ? "lg:pl-[82px]" : "lg:pl-[272px]"}`}>
        <header className="sticky top-0 z-20 flex h-20 items-center justify-between border-b border-[#1E4D3B]/10 bg-[#F6F1E7]/95 px-5 backdrop-blur sm:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#1E4D3B]/10 bg-white text-lg text-[#1E4D3B] lg:hidden"
              aria-label="Abrir menú"
            >
              ☰
            </button>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#9A6A47]">
                Centro de Administración
              </p>
              <h1 className="mt-1 text-xl font-bold text-[#1E4D3B]">{sectionTitle(pathname)}</h1>
            </div>
          </div>
        </header>
        <div className="mx-auto max-w-[1500px] p-5 sm:p-8">{children}</div>
      </div>
    </main>
  );
}
