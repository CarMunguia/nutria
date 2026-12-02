"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";

export function AuthLinkNotice() {
  const searchParams = useSearchParams();
  const errorCode = searchParams.get("error_code");
  const error = searchParams.get("error");

  if (!error && !errorCode) return null;

  const expired = errorCode === "otp_expired";

  return (
    <aside
      role="alert"
      className="mx-auto mt-5 max-w-7xl px-5 sm:px-8 lg:px-10"
    >
      <div className="rounded-2xl border border-[#D5A85B]/50 bg-white p-5 shadow-sm">
        <p className="font-bold text-[#1E4D3B]">
          {expired ? "Este enlace de confirmación venció." : "No se pudo confirmar el correo."}
        </p>
        <p className="mt-1 text-sm leading-6 text-[#1F2A24]/70">
          {expired
            ? "No pasa nada: entra con el mismo correo de registro para retomar tu perfil o solicitar un enlace nuevo."
            : "Inicia sesión con el correo que usaste al registrarte para continuar el proceso."}
        </p>
        <Link
          href="/login?confirmation=failed"
          className="mt-3 inline-flex rounded-full bg-[#1E4D3B] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#163c2e]"
        >
          Retomar mi registro
        </Link>
      </div>
    </aside>
  );
}
