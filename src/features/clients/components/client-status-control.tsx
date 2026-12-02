"use client";

import { useActionState } from "react";
import {
  changeClientStatusAction,
  type ClientFormState,
} from "@/features/clients/actions";
import { clientStatuses, type ClientStatus } from "@/features/clients/types";

const initialState: ClientFormState = { error: null };

export function ClientStatusControl({
  clientId,
  status,
  primaryColor,
}: {
  clientId: string;
  status: ClientStatus;
  primaryColor: string;
}) {
  const [state, formAction, pending] = useActionState(
    changeClientStatusAction,
    initialState
  );

  return (
    <form
      action={formAction}
      className="flex flex-wrap items-end gap-3"
      onSubmit={(event) => {
        const formData = new FormData(event.currentTarget);
        const nextStatus = formData.get("status");
        if (
          nextStatus !== status &&
          !window.confirm(
            nextStatus === "archived"
              ? "¿Archivar este asesorado? El expediente se conservará."
              : "¿Confirmas el cambio de estado de este asesorado?"
          )
        ) {
          event.preventDefault();
        }
      }}
    >
      <input type="hidden" name="client_id" value={clientId} />
      <label className="text-xs font-bold uppercase tracking-wide opacity-60">
        Cambiar estado
        <select
          name="status"
          defaultValue={status}
          className="mt-2 block min-w-40 rounded-xl border border-black/10 bg-white px-3 py-2.5 text-sm font-normal normal-case tracking-normal outline-none focus:border-[#1E4D3B]"
        >
          {clientStatuses.map((value) => (
            <option key={value} value={value}>
              {value === "active" ? "Activo" : value === "inactive" ? "Inactivo" : "Archivado"}
            </option>
          ))}
        </select>
      </label>
      <div>
        <button
          type="submit"
          disabled={pending}
          className="rounded-full border border-black/10 px-4 py-2.5 text-sm font-bold transition hover:bg-black/5 disabled:opacity-50"
          style={{ color: primaryColor }}
        >
          {pending ? "Actualizando..." : "Actualizar estado"}
        </button>
        {state.error && (
          <p role="alert" className="mt-3 max-w-xs text-sm text-red-800">
            {state.error}
          </p>
        )}
      </div>
    </form>
  );
}
