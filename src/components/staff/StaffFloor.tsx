"use client";

import { useEffect, useState } from "react";
import { BAY_ITEMS, type Lang } from "@/lib/constants";
import { api, RequestError } from "@/lib/api";
import { errorText, t } from "@/lib/i18n";
import type { FloorSessionDTO, RosterDTO } from "@/lib/types";

type Floor = { manager: boolean; roster: RosterDTO[]; sessions: FloorSessionDTO[] };

export function StaffFloor({ lang, managerUnlocked, onClockOut }: { lang: Lang; managerUnlocked: boolean; onClockOut: () => void }) {
  const es = lang === "es";
  const [floor, setFloor] = useState<Floor | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [marks, setMarks] = useState<Record<string, "RETURNED" | "MISSING">>({});
  const [name, setName] = useState("");
  const [role, setRole] = useState("Bay Attendant");
  const [code, setCode] = useState("");
  const [resetCode, setResetCode] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  function fail(reason: unknown) {
    const code = reason instanceof RequestError ? reason.code : "REQUEST_FAILED";
    setMessage("");
    setError(errorText(lang, code));
  }

  async function reload() {
    const data = await api<Floor>("/api/staff/floor");
    setFloor(data);
    return data;
  }

  useEffect(() => {
    let stop = false;
    const load = () => {
      api<Floor>("/api/staff/floor")
        .then((data) => {
          if (!stop) {
            setFloor(data);
            setError("");
          }
        })
        .catch((reason: unknown) => {
          if (stop) return;
          const code = reason instanceof RequestError ? reason.code : "REQUEST_FAILED";
          setMessage("");
          setError(errorText(lang, code));
        });
    };
    load();
    const timer = setInterval(load, 3000);
    return () => {
      stop = true;
      clearInterval(timer);
    };
  }, [lang]);

  async function act(sessionId: string, body: unknown) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await api(`/api/staff/bays/${sessionId}`, { method: "POST", body: JSON.stringify(body) });
      await reload();
    } catch (reason) {
      fail(reason);
    } finally {
      setBusy(false);
    }
  }

  async function addPerson() {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      if (name.trim().length < 2 || code.trim().length < 12) throw new RequestError("NEED_CODE");
      await api("/api/staff/manage", { method: "POST", body: JSON.stringify({ name, role, code }) });
      setName("");
      setCode("");
      setMessage(t(lang, "staffAdded"));
      await reload();
    } catch (reason) {
      fail(reason);
    } finally {
      setBusy(false);
    }
  }

  async function saveCode(person: RosterDTO) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const next = (resetCode[person.id] ?? "").trim();
      if (next.length < 12) throw new RequestError("NEED_CODE");
      await api(`/api/staff/manage/${person.id}`, { method: "PATCH", body: JSON.stringify({ code: next }) });
      setResetCode((current) => ({ ...current, [person.id]: "" }));
      setMessage(t(lang, "staffCodeSaved", { name: person.name }));
      await reload();
    } catch (reason) {
      fail(reason);
    } finally {
      setBusy(false);
    }
  }

  async function toggleActive(person: RosterDTO) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await api(`/api/staff/manage/${person.id}`, { method: "PATCH", body: JSON.stringify({ active: !person.active }) });
      await reload();
    } catch (reason) {
      fail(reason);
    } finally {
      setBusy(false);
    }
  }

  const onShift = (floor?.roster ?? []).filter((person) => person.clockedIn && person.active);
  const departed = (floor?.sessions ?? []).filter((session) => session.status === "DEPARTED");
  const showManager = Boolean(floor?.manager || managerUnlocked);

  return (
    <div className="space-y-3">
      {error ? (
        <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800" role="alert" data-testid="floor-error">
          {error}
        </p>
      ) : null}

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-extrabold">{es ? "Turno" : "On shift"}</h2>
          <button
            type="button"
            className="btn-ghost text-xs"
            disabled={busy}
            onClick={() => {
              setBusy(true);
              setError("");
              void api("/api/staff/clock-out", { method: "POST" })
                .then(() => onClockOut())
                .catch(fail)
                .finally(() => setBusy(false));
            }}
            data-testid="clock-out"
          >
            {es ? "Salir del turno" : "Clock out"}
          </button>
        </div>
        <ul className="mt-2 flex flex-wrap gap-2" data-testid="roster">
          {onShift.length === 0 ? <li className="text-xs text-slate-500">{es ? "Nadie en turno." : "Nobody is clocked in."}</li> : null}
          {onShift.map((person) => (
            <li key={person.id} className="rounded-full bg-sky-50 px-3 py-1 text-xs font-bold text-wu-navy">
              {person.name} · {person.activeBays} {person.activeBays === 1 ? (es ? "bahía" : "bay") : es ? "bahías" : "bays"} · ${(person.tipCents / 100).toFixed(2)}
            </li>
          ))}
        </ul>
      </div>

      {departed.length > 0 ? (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4" data-testid="cleanup-alert">
          <h2 className="text-sm font-extrabold text-amber-950">{es ? "El cliente se fue — limpia la bahía" : "Customer left — clean the bay"}</h2>
          <p className="mt-1 text-xs text-amber-900">{es ? "Revisa que cada artículo prestado esté de vuelta." : "Check that every loaned item is back."}</p>
        </div>
      ) : null}

      {(floor?.sessions ?? []).map((session) => (
        <article key={session.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm" data-testid={`bay-session-${session.bay}`}>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="text-sm font-extrabold">
                {es ? "Bahía" : "Bay"} #{session.bay} · {session.customerName}
              </div>
              <div className="text-xs text-slate-500">
                {session.plate || (es ? "sin placa" : "no plate")} · {session.attendant?.name ?? (es ? "sin asignar" : "unassigned")} · {session.status === "DEPARTED" ? (es ? "se fue" : "left") : es ? "en bahía" : "in bay"}
              </div>
            </div>
            <div className="text-xs font-bold text-emerald-700">${(session.tipCents / 100).toFixed(2)}</div>
          </div>
          <ul className="mt-2 space-y-1 text-xs">
            {session.items.length === 0 ? <li className="text-slate-500">{es ? "Sin artículos prestados." : "No loaned items."}</li> : null}
            {session.items.map((item) => (
              <li key={item.id} className="flex flex-wrap items-center gap-2">
                <span className="font-semibold">{item.label}</span>
                {session.status === "DEPARTED" ? (
                  <>
                    <button type="button" className={marks[item.id] === "RETURNED" || (!marks[item.id] && item.status !== "MISSING") ? "rounded-lg bg-wu-blue px-2 py-1 text-[11px] font-bold text-white" : "rounded-lg border px-2 py-1 text-[11px] font-bold"} onClick={() => setMarks((current) => ({ ...current, [item.id]: "RETURNED" }))}>
                      {es ? "Devuelto" : "Returned"}
                    </button>
                    <button type="button" className={marks[item.id] === "MISSING" ? "rounded-lg bg-rose-600 px-2 py-1 text-[11px] font-bold text-white" : "rounded-lg border px-2 py-1 text-[11px] font-bold"} onClick={() => setMarks((current) => ({ ...current, [item.id]: "MISSING" }))}>
                      {es ? "Falta" : "Missing"}
                    </button>
                    <input className="field min-w-40 flex-1" placeholder={es ? "Nota si falta" : "Note if missing"} value={notes[item.id] ?? ""} onChange={(event) => setNotes((current) => ({ ...current, [item.id]: event.target.value }))} />
                  </>
                ) : (
                  <span className="text-slate-500">{item.status}</span>
                )}
              </li>
            ))}
          </ul>
          <div className="mt-3 flex flex-wrap gap-2">
            {session.status === "ACTIVE" ? (
              <>
                <label className="text-xs font-semibold text-slate-600">
                  {es ? "Reasignar" : "Reassign"}
                  <select
                    className="field mt-1"
                    value={session.attendant?.id ?? ""}
                    disabled={busy}
                    onChange={(event) => {
                      if (event.target.value) void act(session.id, { action: "reassign", staffId: event.target.value });
                    }}
                    data-testid={`reassign-${session.bay}`}
                  >
                    <option value="">{es ? "Elegir" : "Choose"}</option>
                    {onShift.map((person) => (
                      <option key={person.id} value={person.id}>
                        {person.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-xs font-semibold text-slate-600">
                  {es ? "Prestar" : "Hand out"}
                  <select
                    className="field mt-1"
                    defaultValue=""
                    disabled={busy}
                    onChange={(event) => {
                      if (!event.target.value) return;
                      void act(session.id, { action: "loan", itemKey: event.target.value });
                      event.target.value = "";
                    }}
                  >
                    <option value="">{es ? "Artículo" : "Item"}</option>
                    {BAY_ITEMS.map((item) => (
                      <option key={item.key} value={item.key}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                </label>
                <button type="button" className="btn-ghost self-end text-xs" disabled={busy} onClick={() => void act(session.id, { action: "depart" })} data-testid={`depart-${session.bay}`}>
                  {es ? "Marcar salida" : "Mark departed"}
                </button>
              </>
            ) : (
              <button
                type="button"
                className="btn-blue text-xs"
                disabled={busy}
                onClick={() =>
                  void act(session.id, {
                    action: "checklist",
                    items: session.items.map((item) => ({
                      id: item.id,
                      status: marks[item.id] ?? "RETURNED",
                      note: notes[item.id] ?? "",
                    })),
                  })
                }
                data-testid={`checklist-${session.bay}`}
              >
                {es ? "Guardar revisión" : "Save cleanup"}
              </button>
            )}
          </div>
        </article>
      ))}

      {showManager ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm" data-testid="manager-panel">
          <h2 className="text-sm font-extrabold">{es ? "Equipo" : "Team"}</h2>
          <p className="mt-1 text-xs text-slate-500">
            {es ? "Asigna un código personal de 12 caracteres o más para que cada persona pueda fichar." : "Set a personal code of at least 12 characters so each person can clock in."}
          </p>
          <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_1fr_1fr_auto]">
            <input className="field" placeholder={es ? "Nombre" : "Name"} value={name} onChange={(event) => setName(event.target.value)} data-testid="staff-name" />
            <input className="field" placeholder={es ? "Puesto" : "Role"} value={role} onChange={(event) => setRole(event.target.value)} />
            <input className="field" placeholder={es ? "Código (12+)" : "Code (12+)"} value={code} onChange={(event) => setCode(event.target.value)} data-testid="staff-code" />
            <button type="button" className="btn-blue text-xs" disabled={busy || name.trim().length < 2 || code.trim().length < 12} onClick={() => void addPerson()} data-testid="staff-add">
              {es ? "Agregar" : "Add"}
            </button>
          </div>
          <ul className="mt-3 space-y-2">
            {(floor?.roster ?? []).map((person) => {
              const draft = resetCode[person.id] ?? "";
              return (
                <li key={person.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-100 p-2 text-xs">
                  <span className="font-bold">{person.name}</span>
                  <span className="text-slate-500">{person.role}</span>
                  <span>{person.hasCode ? (es ? "con código" : "has code") : es ? "sin código" : "no code"}</span>
                  <span>${(person.tipCents / 100).toFixed(2)}</span>
                  <input
                    className="field w-36"
                    placeholder={es ? "Nuevo código (12+)" : "New code (12+)"}
                    value={draft}
                    onChange={(event) => setResetCode((current) => ({ ...current, [person.id]: event.target.value }))}
                    data-testid={`reset-${person.id}`}
                  />
                  <button type="button" className="btn-ghost text-[11px]" disabled={busy || draft.trim().length < 12} onClick={() => void saveCode(person)} data-testid={`save-code-${person.id}`}>
                    {es ? "Guardar código" : "Save code"}
                  </button>
                  <button type="button" className="btn-ghost text-[11px]" disabled={busy} onClick={() => void toggleActive(person)}>
                    {person.active ? (es ? "Desactivar" : "Deactivate") : es ? "Activar" : "Activate"}
                  </button>
                </li>
              );
            })}
          </ul>
          {!floor && managerUnlocked ? <p className="mt-2 text-xs text-slate-500">{t(lang, "staffFloorError")}</p> : null}
          {message ? <p className="mt-2 text-xs font-semibold text-emerald-800" data-testid="floor-message">{message}</p> : null}
        </div>
      ) : null}
    </div>
  );
}
