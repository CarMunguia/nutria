"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";

export function AdminLoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const unauthorized = searchParams.get("error") === "unauthorized";
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState(
    unauthorized ? "Tu cuenta no tiene permisos activos de Super Administrador." : ""
  );

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");

    const formData = new FormData(event.currentTarget);
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithPassword({
      email: String(formData.get("email") ?? "").trim(),
      password: String(formData.get("password") ?? ""),
    });

    if (error) {
      setMessage(
        /email not confirmed/i.test(error.message)
          ? "Confirma tu correo antes de ingresar al Centro de Administración."
          : "No pudimos iniciar sesión con esos datos. Verifica tu correo y contraseña."
      );
      setBusy(false);
      return;
    }

    const response = await fetch("/api/admin/session", { method: "POST" });
    if (!response.ok) {
      await supabase.auth.signOut();
      setMessage(
        response.status === 403
          ? "Tu cuenta no tiene permisos activos de Super Administrador."
          : "No se pudo verificar tu acceso administrativo."
      );
      setBusy(false);
      return;
    }

    router.push("/admin/dashboard");
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5">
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
        <span className="mt-2 flex rounded-xl border border-[#1E4D3B]/15 focus-within:border-[#1E4D3B]">
          <input
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            required
            className="min-w-0 flex-1 rounded-l-xl px-4 py-3 font-normal outline-none"
          />
          <button
            type="button"
            onClick={() => setShowPassword((current) => !current)}
            className="px-4 text-sm font-bold text-[#1E4D3B]"
            aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
          >
            {showPassword ? "Ocultar" : "Mostrar"}
          </button>
        </span>
      </label>
      {message && (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm leading-6 text-red-800">
          {message}
        </p>
      )}
      <Button disabled={busy} className="w-full">
        {busy ? "Verificando acceso..." : "Iniciar sesión"}
      </Button>
    </form>
  );
}
