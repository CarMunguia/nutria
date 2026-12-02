"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";

const pendingEmailEvent = "nutria:pending-signup-email";

function subscribeToPendingEmail(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(pendingEmailEvent, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(pendingEmailEvent, callback);
  };
}

function getPendingEmail() {
  return window.sessionStorage.getItem("nutria.pendingSignupEmail") ?? "";
}

export function LoginForm({
  confirmationRequired,
  confirmationFailed,
}: {
  confirmationRequired: boolean;
  confirmationFailed: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(
    confirmationFailed
      ? "El enlace pudo haber vencido o ya fue utilizado. Puedes solicitar uno nuevo."
      : confirmationRequired
        ? "Confirma tu correo desde el enlace que te enviamos y vuelve para continuar."
        : ""
  );
  const pendingEmail = useSyncExternalStore(
    subscribeToPendingEmail,
    getPendingEmail,
    () => ""
  );
  const [email, setEmail] = useState<string | null>(null);
  const displayedEmail = email ?? pendingEmail;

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
          ? "Confirma tu correo para iniciar sesión."
          : "No pudimos iniciar sesión con esos datos. Verifica tu correo y contraseña."
      );
      setBusy(false);
      return;
    }

    window.sessionStorage.removeItem("nutria.pendingSignupEmail");
    router.push("/dashboard");
    router.refresh();
  }

  async function resendConfirmation() {
    if (!displayedEmail.trim()) {
      setMessage("Escribe tu correo para enviarte un nuevo enlace.");
      return;
    }

    setBusy(true);
    setMessage("");
    const supabase = createClient();
    const { error } = await supabase.auth.resend({
      type: "signup",
      email: displayedEmail.trim(),
      options: {
        emailRedirectTo: new URL(
          "/auth/confirm?next=/onboarding",
          process.env.NEXT_PUBLIC_SITE_URL || window.location.origin
        ).toString(),
      },
    });

    if (error) {
      setMessage(`No pudimos reenviar el correo: ${error.message}`);
    } else {
      setMessage(
        "Si hay una cuenta pendiente para este correo, recibirás un nuevo enlace de confirmación."
      );
    }
    setBusy(false);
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
          value={displayedEmail}
          onChange={(event) => setEmail(event.target.value)}
          className="mt-2 w-full rounded-xl border border-[#1E4D3B]/15 px-4 py-3 font-normal outline-none focus:border-[#1E4D3B]"
        />
      </label>
      <label className="block text-sm font-semibold">
        Contraseña
        <input
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className="mt-2 w-full rounded-xl border border-[#1E4D3B]/15 px-4 py-3 font-normal outline-none focus:border-[#1E4D3B]"
        />
      </label>
      {message && (
        <p role="status" className="rounded-xl bg-[#F6F1E7] px-4 py-3 text-sm leading-6">
          {message}
        </p>
      )}
      <Button
        disabled={busy}
        className="w-full"
      >
        {busy ? "Iniciando sesión..." : "Iniciar sesión"}
      </Button>
      {(confirmationRequired || confirmationFailed) && (
        <button
          type="button"
          disabled={busy}
          onClick={resendConfirmation}
          className="w-full text-center text-sm font-semibold text-[#1E4D3B] underline disabled:opacity-60"
        >
          Reenviar correo de confirmación
        </button>
      )}
      <p className="text-center text-sm text-[#1F2A24]/65">
        ¿Aún no tienes cuenta?{" "}
        <Link href="/register?trial=30-days" className="font-bold text-[#1E4D3B] underline">
          Comienza tu prueba gratis
        </Link>
      </p>
    </form>
  );
}
