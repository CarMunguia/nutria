"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { createClientAction, type ClientFormState } from "@/features/clients/actions";

const initialState: ClientFormState = { error: null };

export function ClientCreateForm({
  primaryColor,
  defaultStatus = "active",
  reachedLimit = false,
}: {
  primaryColor: string;
  defaultStatus?: "active" | "inactive";
  reachedLimit?: boolean;
}) {
  const [state, formAction, pending] = useActionState(createClientAction, initialState);

  return (
    <form action={formAction} className="space-y-7">
      <section>
        <h2 className="text-lg font-bold text-[#1E4D3B]">Información personal</h2>
        <div className="mt-4 grid gap-5 sm:grid-cols-2">
          <label className="text-sm font-semibold">
            Nombre <span className="text-red-700">*</span>
            <input
              name="first_name"
              required
              maxLength={100}
              autoComplete="given-name"
              className="mt-2 w-full rounded-xl border border-[#1E4D3B]/15 bg-white px-4 py-3 font-normal outline-none focus:border-[#1E4D3B]"
            />
          </label>
          <label className="text-sm font-semibold">
            Apellidos <span className="text-red-700">*</span>
            <input
              name="last_name"
              required
              maxLength={100}
              autoComplete="family-name"
              className="mt-2 w-full rounded-xl border border-[#1E4D3B]/15 bg-white px-4 py-3 font-normal outline-none focus:border-[#1E4D3B]"
            />
          </label>
          <label className="text-sm font-semibold">
            Correo electrónico
            <input
              name="email"
              type="email"
              maxLength={255}
              autoComplete="email"
              className="mt-2 w-full rounded-xl border border-[#1E4D3B]/15 bg-white px-4 py-3 font-normal outline-none focus:border-[#1E4D3B]"
            />
          </label>
          <label className="text-sm font-semibold">
            Teléfono
            <input
              name="phone"
              type="tel"
              maxLength={30}
              autoComplete="tel"
              placeholder="+52 55 1234 5678"
              className="mt-2 w-full rounded-xl border border-[#1E4D3B]/15 bg-white px-4 py-3 font-normal outline-none focus:border-[#1E4D3B]"
            />
          </label>
          <label className="text-sm font-semibold">
            Fecha de nacimiento
            <input
              name="date_of_birth"
              type="date"
              max={new Date().toISOString().slice(0, 10)}
              className="mt-2 w-full rounded-xl border border-[#1E4D3B]/15 bg-white px-4 py-3 font-normal outline-none focus:border-[#1E4D3B]"
            />
          </label>
          <label className="text-sm font-semibold">
            Género
            <select
              name="gender"
              defaultValue=""
              className="mt-2 w-full rounded-xl border border-[#1E4D3B]/15 bg-white px-4 py-3 font-normal outline-none focus:border-[#1E4D3B]"
            >
              <option value="">Prefiero no indicarlo</option>
              <option value="female">Mujer</option>
              <option value="male">Hombre</option>
              <option value="other">Otro</option>
              <option value="prefer_not_to_say">Prefiero no decirlo</option>
            </select>
          </label>
          <label className="text-sm font-semibold">
            Estado
            <select
              name="status"
              defaultValue={defaultStatus}
              className="mt-2 w-full rounded-xl border border-[#1E4D3B]/15 bg-white px-4 py-3 font-normal outline-none focus:border-[#1E4D3B]"
            >
              <option value="active">Activo</option>
              <option value="inactive">Inactivo</option>
              <option value="archived">Archivado</option>
            </select>
          </label>
          <label className="text-sm font-semibold sm:col-span-2">
            Fotografía de perfil
            <input
              name="avatar"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="mt-2 block w-full rounded-xl border border-[#1E4D3B]/15 bg-white p-3 text-sm font-normal file:mr-3 file:rounded-full file:border-0 file:bg-[#E6F1F2] file:px-4 file:py-2 file:font-semibold file:text-[#1E4D3B]"
            />
            <span className="mt-1 block text-xs font-normal text-[#1F2A24]/55">
              JPG, PNG o WebP, máximo 5 MB. No se vincula una cuenta Nutria con este registro.
            </span>
          </label>
        </div>
      </section>

      {reachedLimit && (
        <div role="status" className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-950">
          Alcanzaste el límite de asesorados activos. Puedes registrar este perfil como inactivo; el servidor impedirá añadir más activos hasta liberar un espacio o cambiar de plan.
        </div>
      )}
      <div className="rounded-2xl border border-[#1E4D3B]/10 bg-[#F6F1E7]/60 p-4 text-sm leading-6 text-[#1F2A24]/70">
        Al guardar, también se crea el expediente inicial de salud. Podrás completarlo desde las
        siguientes etapas del módulo.
      </div>

      {state.error && (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">
          {state.error}
        </p>
      )}

      <Button
        disabled={pending}
        style={{ backgroundColor: primaryColor }}
        className="w-full sm:w-auto"
      >
        {pending ? "Guardando asesorado..." : "Guardar asesorado"}
      </Button>
    </form>
  );
}
