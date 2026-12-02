"use client";

import { useEffect } from "react";

export default function ClientsError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Error en el módulo de asesorados", error);
  }, [error]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F6F1E7] px-5 py-10 text-[#1F2A24]">
      <section className="w-full max-w-lg rounded-3xl bg-white p-8 text-center shadow-lg shadow-[#1E4D3B]/5">
        <h1 className="text-2xl font-bold text-[#1E4D3B]">No se pudo cargar Asesorados</h1>
        <p className="mt-3 text-sm leading-6 text-[#1F2A24]/65">
          Ocurrió un problema al consultar la organización o sus registros. Intenta de nuevo.
        </p>
        <button
          type="button"
          onClick={reset}
          className="mt-6 rounded-full bg-[#1E4D3B] px-5 py-3 text-sm font-bold text-white"
        >
          Reintentar
        </button>
      </section>
    </main>
  );
}
