"use client";

import { useActionState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { updateClientAction, type ClientFormState } from "@/features/clients/actions";
import type { ClientGender, ClientStatus } from "@/features/clients/types";

type Props = {
  client: {
    id: string;
    first_name: string;
    last_name: string;
    email: string | null;
    phone: string | null;
    date_of_birth: string | null;
    gender: ClientGender | null;
    status: ClientStatus;
  };
  primaryColor: string;
};

const initialState: ClientFormState = { error: null };

export function ClientEditForm({ client, primaryColor }: Props) {
  const [state, formAction, pending] = useActionState(updateClientAction, initialState);

  return (
    <form action={formAction} className="space-y-6">
      <input type="hidden" name="client_id" value={client.id} />
      <div className="grid gap-5 sm:grid-cols-2">
        <label className="text-sm font-semibold">
          Nombre <span className="text-red-700">*</span>
          <input
            name="first_name"
            defaultValue={client.first_name}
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
            defaultValue={client.last_name}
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
            defaultValue={client.email ?? ""}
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
            defaultValue={client.phone ?? ""}
            maxLength={30}
            autoComplete="tel"
            className="mt-2 w-full rounded-xl border border-[#1E4D3B]/15 bg-white px-4 py-3 font-normal outline-none focus:border-[#1E4D3B]"
          />
        </label>
        <label className="text-sm font-semibold">
          Fecha de nacimiento
          <input
            name="date_of_birth"
            type="date"
            defaultValue={client.date_of_birth ?? ""}
            max={new Date().toISOString().slice(0, 10)}
            className="mt-2 w-full rounded-xl border border-[#1E4D3B]/15 bg-white px-4 py-3 font-normal outline-none focus:border-[#1E4D3B]"
          />
        </label>
        <label className="text-sm font-semibold">
          Género
          <select
            name="gender"
            defaultValue={client.gender ?? ""}
            className="mt-2 w-full rounded-xl border border-[#1E4D3B]/15 bg-white px-4 py-3 font-normal outline-none focus:border-[#1E4D3B]"
          >
            <option value="">Prefiero no indicarlo</option>
            <option value="female">Mujer</option>
            <option value="male">Hombre</option>
            <option value="other">Otro</option>
            <option value="prefer_not_to_say">Prefiero no decirlo</option>
          </select>
        </label>
        <label className="text-sm font-semibold sm:col-span-2">
          Cambiar fotografía de perfil
          <input
            name="avatar"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="mt-2 block w-full rounded-xl border border-[#1E4D3B]/15 bg-white p-3 text-sm font-normal file:mr-3 file:rounded-full file:border-0 file:bg-[#E6F1F2] file:px-4 file:py-2 file:font-semibold file:text-[#1E4D3B]"
          />
          <span className="mt-1 block text-xs font-normal text-[#1F2A24]/55">
            JPG, PNG o WebP, máximo 5 MB. Déjalo vacío para conservar la fotografía actual.
          </span>
        </label>
      </div>

      {state.error && (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">
          {state.error}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={pending} style={{ backgroundColor: primaryColor }}>
          {pending ? "Guardando..." : "Guardar cambios"}
        </Button>
        <Link
          href={`/dashboard/clients/${client.id}`}
          className="rounded-full border border-[#1E4D3B]/20 px-6 py-3.5 text-sm font-bold text-[#1E4D3B] transition hover:bg-[#F6F1E7]"
        >
          Cancelar
        </Link>
      </div>
    </form>
  );
}
