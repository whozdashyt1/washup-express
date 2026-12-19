"use client";

import { useEffect, useState } from "react";
import { type Lang, type TicketKind, type TicketStatus } from "@/lib/constants";
import { api, RequestError } from "@/lib/api";
import { formatLocation, formatTicketTitle, staffStatus, timeAgo } from "@/lib/copy";
import { errorText, t } from "@/lib/i18n";
import type { StaffDTO, TicketDTO, WashEventDTO } from "@/lib/types";
import { SiteHeader } from "../SiteHeader";
import { StaffFloor } from "./StaffFloor";
import { usePrefs } from "../usePrefs";

const STATUSES = ["ALL", "NEW", "IN_PROGRESS", "DONE"] as const;
const KINDS = ["ALL", "supply", "alert", "detail", "save", "cancel"] as const;

function kindClass(kind: TicketKind): string {
  if (kind === "detail") return "border-emerald-500/30 bg-emerald-500/15 text-emerald-700";
  if (kind === "save") return "border-sky-500/30 bg-sky-500/15 text-sky-700";
  if (kind === "alert" || kind === "cancel") return "border-rose-500/30 bg-rose-500/15 text-rose-700";
  return "border-amber-500/30 bg-amber-500/15 text-amber-700";
}

export function StaffConsole() {
  const { lang, setLang, theme, setTheme, ready } = usePrefs();
  const [plate, setPlate] = useState("");
  const [tickets, setTickets] = useState<TicketDTO[]>([]);
  const [openCount, setOpenCount] = useState(0);
  const [events, setEvents] = useState<WashEventDTO[]>([]);
  const [staff, setStaff] = useState<StaffDTO[]>([]);
  const [status, setStatus] = useState<(typeof STATUSES)[number]>("ALL");
  const [kind, setKind] = useState<(typeof KINDS)[number]>("ALL");
  const [choices, setChoices] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const [unlocked, setUnlocked] = useState(false);
  const [checked, setChecked] = useState(false);
  const [boothCode, setBoothCode] = useState("");
  const [pin, setPin] = useState("");
  const [showPin, setShowPin] = useState(false);
  const [showBooth, setShowBooth] = useState(false);
  const [clockError, setClockError] = useState("");
  const [managerError, setManagerError] = useState("");
  const [shift, setShift] = useState<{ id: string; name: string } | null>(null);
  const onDuty = unlocked || Boolean(shift);

  useEffect(() => {
    Promise.all([
      api("/api/staff/session").then(() => true).catch(() => false),
      api<{ shift: { id: string; name: string } | null }>("/api/staff/shift").then((data) => data.shift).catch(() => null),
    ])
      .then(([manager, next]) => {
        setUnlocked(manager);
        setShift(next);
      })
      .finally(() => setChecked(true));
  }, []);

  useEffect(() => {
    if (!onDuty) return;
    api<{ staff: StaffDTO[] }>("/api/staff")
      .then((data) => setStaff(data.staff))
      .catch(() => undefined);
  }, [onDuty]);

  useEffect(() => {
    if (!ready || !onDuty) return;
    let stop = false;
    const load = async () => {
      try {
        const params = new URLSearchParams();
        if (status !== "ALL") params.set("status", status);
        if (kind !== "ALL") params.set("kind", kind);
        const [queue, feed] = await Promise.all([
          api<{ tickets: TicketDTO[]; openCount: number }>(`/api/tickets?${params.toString()}`),
          api<{ events: WashEventDTO[] }>("/api/washassist/events"),
        ]);
        if (stop) return;
        setTickets(queue.tickets);
        setOpenCount(queue.openCount);
        setEvents(feed.events);
        setUpdatedAt(new Date());
      } catch {
        if (!stop) setError(t(lang, "errGeneric"));
      }
    };
    load();
    const timer = setInterval(load, 3000);
    return () => {
      stop = true;
      clearInterval(timer);
    };
  }, [ready, status, kind, lang, onDuty]);

  const joshId = staff.find((member) => member.name === "Josh")?.id ?? staff[0]?.id ?? "";
  const rule = t(lang, "ruleExpress");

  async function patchTicket(publicId: string, body: { status?: "IN_PROGRESS" | "DONE"; assigneeId?: string }) {
    setBusyId(publicId);
    setError("");
    try {
      await api(`/api/tickets/${publicId}`, { method: "PATCH", body: JSON.stringify(body) });
      const params = new URLSearchParams();
      if (status !== "ALL") params.set("status", status);
      if (kind !== "ALL") params.set("kind", kind);
      const queue = await api<{ tickets: TicketDTO[]; openCount: number }>(`/api/tickets?${params.toString()}`);
      setTickets(queue.tickets);
      setOpenCount(queue.openCount);
      const feed = await api<{ events: WashEventDTO[] }>("/api/washassist/events");
      setEvents(feed.events);
    } catch (reason) {
      const code = reason instanceof RequestError ? reason.code : "REQUEST_FAILED";
      setError(errorText(lang, code));
    } finally {
      setBusyId(null);
    }
  }

  async function clearDone() {
    if (!window.confirm(t(lang, "clearDoneConfirm"))) return;
    setError("");
    try {
      await api("/api/tickets/clear-done", { method: "POST" });
      setTickets((current) => current.filter((ticket) => ticket.status !== "DONE"));
    } catch (reason) {
      const code = reason instanceof RequestError ? reason.code : "REQUEST_FAILED";
      setError(errorText(lang, code));
    }
  }

  async function startFresh() {
    if (!window.confirm(lang === "es" ? "¿Archivar todos los pedidos abiertos?" : "Archive every open order so the queue starts fresh?")) return;
    setError("");
    try {
      await api("/api/tickets/start-fresh", { method: "POST" });
      setTickets([]);
      setOpenCount(0);
    } catch (reason) {
      const code = reason instanceof RequestError ? reason.code : "REQUEST_FAILED";
      setError(errorText(lang, code));
    }
  }

  async function simulate(type: "visit" | "renewal" | "referral") {
    setBusyId(type);
    setError("");
    setNotice("");
    try {
      const result = await api<{ message: string }>("/api/washassist/simulate", {
        method: "POST",
        body: JSON.stringify({ type, plate: plate.trim().toUpperCase() }),
      });
      setNotice(result.message);
      const feed = await api<{ events: WashEventDTO[] }>("/api/washassist/events");
      setEvents(feed.events);
    } catch (reason) {
      const code = reason instanceof RequestError ? reason.code : "REQUEST_FAILED";
      if (type === "referral" && code === "ENROLL_REQUIRED") setError(t(lang, "errEnrollReferral"));
      else setError(errorText(lang, code === "ENROLL_REQUIRED" && type === "visit" ? "ENROLL_REQUIRED" : code));
      const feed = await api<{ events: WashEventDTO[] }>("/api/washassist/events").catch(() => null);
      if (feed) setEvents(feed.events);
    } finally {
      setBusyId(null);
    }
  }

  function assigneeFor(ticket: TicketDTO): string {
    return choices[ticket.publicId] ?? ticket.assignee?.id ?? joshId;
  }

  function gateMessage(code: string, wrong: string): string {
    if (code === "TOO_MANY_ATTEMPTS") return lang === "es" ? "Demasiados intentos. Espera unos minutos." : "Too many attempts. Wait a few minutes and try again.";
    if (code === "BOOTH_UNCONFIGURED") {
      return lang === "es"
        ? "WASHUP_BOOTH_TOKEN no está listo en App Secrets. Copia ese valor (16+ caracteres), no el nombre ni WASHUP_WEBHOOK_TOKEN."
        : "WASHUP_BOOTH_TOKEN isn't ready in App Secrets. Copy that value (16+ characters), not the name and not WASHUP_WEBHOOK_TOKEN.";
    }
    if (code === "NEED_BOOTH_CODE") {
      return lang === "es"
        ? "El código del puesto necesita 16 caracteres o más. Copia WASHUP_BOOTH_TOKEN desde la tarjeta de Secrets."
        : "The booth code needs at least 16 characters. Copy WASHUP_BOOTH_TOKEN from the Secrets card.";
    }
    if (code === "NEED_CODE") return lang === "es" ? "El código personal necesita 12 caracteres o más. Pide uno nuevo en gerencia." : "Personal codes need at least 12 characters. Ask the manager for a new one.";
    return wrong;
  }

  function cleanedBoothCode(value: string): string {
    return value.replace(/^\uFEFF/, "").replace(/[\r\n\t]+/g, "").trim().replace(/^["']|["']$/g, "").trim();
  }

  async function unlockBooth() {
    setBusyId("booth");
    setManagerError("");
    try {
      await api("/api/staff/unlock", { method: "POST", body: JSON.stringify({ code: cleanedBoothCode(boothCode) }) });
      setUnlocked(true);
      setBoothCode("");
    } catch (reason) {
      const code = reason instanceof RequestError ? reason.code : "";
      setManagerError(gateMessage(code, lang === "es" ? "Ese código del puesto no coincide. Usa el valor de WASHUP_BOOTH_TOKEN, no WASHUP_WEBHOOK_TOKEN." : "That booth code does not match. Use the WASHUP_BOOTH_TOKEN value, not WASHUP_WEBHOOK_TOKEN."));
    } finally {
      setBusyId(null);
    }
  }

  async function clockIn() {
    setBusyId("clock");
    setClockError("");
    try {
      const data = await api<{ shift: { id: string; name: string } }>("/api/staff/clock-in", { method: "POST", body: JSON.stringify({ code: pin.trim() }) });
      setShift(data.shift);
      setPin("");
    } catch (reason) {
      const code = reason instanceof RequestError ? reason.code : "";
      setClockError(gateMessage(code, lang === "es" ? "Ese código personal no coincide." : "That personal code does not match."));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="min-h-dvh" data-testid="staff-console">
      <SiteHeader lang={lang} onLang={setLang} theme={theme} onTheme={setTheme} />
      {!checked || !onDuty ? (
        <main className="mx-auto grid max-w-3xl gap-3 px-3 py-8 sm:grid-cols-2">
          <form
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            onSubmit={(event) => {
              event.preventDefault();
              void clockIn();
            }}
          >
            <h1 className="text-base font-extrabold">{lang === "es" ? "Fichar" : "Clock in"}</h1>
            <p className="mt-1 text-xs text-slate-500">
              {lang === "es" ? "Entra con tu código personal. Tu nombre queda en el turno." : "Enter your personal code. Your name joins the on-shift roster."}
            </p>
            {clockError ? <p className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800" role="alert">{clockError}</p> : null}
            <div className="mt-3 flex gap-2">
              <input className="field" type={showPin ? "text" : "password"} autoComplete="current-password" value={pin} onChange={(event) => setPin(event.target.value)} data-testid="clock-code" />
              <button type="button" className="btn-ghost shrink-0 text-xs" onClick={() => setShowPin((current) => !current)}>
                {showPin ? (lang === "es" ? "Ocultar" : "Hide") : lang === "es" ? "Ver" : "Show"}
              </button>
            </div>
            <button type="submit" className="btn-blue mt-3 w-full" disabled={!checked || busyId === "clock" || pin.trim().length < 12} data-testid="clock-in">
              {lang === "es" ? "Fichar entrada" : "Clock in"}
            </button>
          </form>
          <form
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            onSubmit={(event) => {
              event.preventDefault();
              void unlockBooth();
            }}
          >
            <h2 className="text-base font-extrabold">{lang === "es" ? "Gerencia" : "Manager"}</h2>
            <p className="mt-1 text-xs text-slate-500">
              {lang === "es"
                ? "Copia el valor de WASHUP_BOOTH_TOKEN desde la tarjeta Secrets / App Secrets (16+ caracteres). No uses el nombre del secreto ni WASHUP_WEBHOOK_TOKEN. Julz, Josh, Tony, Orlando y Manuel ya están en la lista."
                : "Copy the WASHUP_BOOTH_TOKEN value from the Secrets card / App Secrets (16+ characters). Do not paste the secret name or WASHUP_WEBHOOK_TOKEN. Julz, Josh, Tony, Orlando, and Manuel are already on the list."}
            </p>
            {managerError ? <p className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800" role="alert" data-testid="manager-error">{managerError}</p> : null}
            <div className="mt-3 flex gap-2">
              <input className="field" type={showBooth ? "text" : "password"} autoComplete="current-password" value={boothCode} onChange={(event) => setBoothCode(event.target.value)} data-testid="booth-code" />
              <button type="button" className="btn-ghost shrink-0 text-xs" onClick={() => setShowBooth((current) => !current)} data-testid="booth-visibility">
                {showBooth ? (lang === "es" ? "Ocultar" : "Hide") : lang === "es" ? "Ver" : "Show"}
              </button>
            </div>
            <button type="submit" className="btn-ghost mt-3 w-full" disabled={!checked || busyId === "booth" || cleanedBoothCode(boothCode).length < 16} data-testid="booth-unlock">
              {lang === "es" ? "Abrir gerencia" : "Open manager"}
            </button>
          </form>
        </main>
      ) : (
      <main className="mx-auto grid max-w-6xl gap-4 px-3 py-4 lg:grid-cols-5 sm:px-5">
        <section className="space-y-3 lg:col-span-3">
          <StaffFloor
            lang={lang}
            managerUnlocked={unlocked}
            onClockOut={() => {
              setShift(null);
            }}
          />
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <h1 className="flex items-center gap-2 text-base font-extrabold text-slate-900">
                  <span className="pulse-ring inline-block h-2.5 w-2.5 rounded-full bg-wu-green" />
                  {t(lang, "staffTitle")}
                </h1>
                <p className="mt-1 text-xs text-slate-500">
                  {t(lang, "booth")} · {t(lang, "staffSubtitle")}
                </p>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <span className="rounded-full bg-wu-blue/10 px-2.5 py-1 font-bold text-wu-blue" data-testid="open-count">
                  {t(lang, "openCount", { n: openCount })}
                </span>
                <button type="button" className="rounded-lg border border-slate-200 px-2.5 py-1 font-semibold" onClick={clearDone} data-testid="clear-done">
                  {t(lang, "clearDone")}
                </button>
                <button type="button" className="rounded-lg border border-slate-200 px-2.5 py-1 font-semibold" onClick={startFresh} data-testid="start-fresh">
                  {lang === "es" ? "Empezar de cero" : "Start fresh"}
                </button>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap gap-2 text-xs">
              <span className="self-center font-semibold text-slate-500">{t(lang, "filterStatus")}</span>
              {STATUSES.map((item) => (
                <button key={item} type="button" onClick={() => setStatus(item)} className={status === item ? "rounded-full bg-wu-navy px-2.5 py-1 font-bold text-white" : "rounded-full border border-slate-200 px-2.5 py-1 font-semibold text-slate-600"} data-testid={`filter-status-${item}`}>
                  {item === "ALL" ? t(lang, "all") : item === "NEW" ? t(lang, "newStatus") : item === "IN_PROGRESS" ? t(lang, "inProgress") : t(lang, "doneStatus")}
                </button>
              ))}
              <span className="ml-1 self-center font-semibold text-slate-500">{t(lang, "filterKind")}</span>
              {KINDS.map((item) => (
                <button key={item} type="button" onClick={() => setKind(item)} className={kind === item ? "rounded-full bg-wu-blue px-2.5 py-1 font-bold text-white" : "rounded-full border border-slate-200 px-2.5 py-1 font-semibold text-slate-600"} data-testid={`filter-kind-${item}`}>
                  {item === "ALL" ? t(lang, "all") : item === "supply" ? t(lang, "kindSupply") : item === "alert" ? t(lang, "kindAlert") : item === "detail" ? t(lang, "kindDetail") : item === "save" ? t(lang, "kindSave") : t(lang, "kindCancel")}
                </button>
              ))}
            </div>

            {error ? <p className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800" role="alert">{error}</p> : null}

            <div className="mt-3 space-y-2.5" data-testid="ticket-list">
              {tickets.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500">{t(lang, "noTickets")}</div>
              ) : (
                tickets.map((ticket) => {
                  const selectedAssignee = assigneeFor(ticket);
                  return (
                    <article key={ticket.publicId} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3" data-testid={`ticket-${ticket.publicId}`}>
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={`rounded-md border px-2 py-0.5 text-[11px] font-extrabold ${kindClass(ticket.kind)}`}>
                            {ticket.paid ? `PAID ${ticket.priceLabel}` : ticket.kind.toUpperCase()}
                          </span>
                          <span className="text-sm font-extrabold">{formatTicketTitle(lang, ticket.titleKey, ticket.titleParams)}</span>
                          <span className="text-[11px] font-bold text-slate-400">{staffStatus(ticket.status as TicketStatus)}</span>
                        </div>
                        <div className="text-xs text-slate-500">
                          <strong>{t(lang, "location")}:</strong> {formatLocation(lang, ticket.locationKey, ticket.locationParams)} • <strong>{t(lang, "customer")}:</strong> {ticket.customerLabel} • {timeAgo(ticket.createdAt, lang)}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {ticket.status !== "DONE" ? (
                          <label className="text-[11px] font-semibold text-slate-500">
                            {t(lang, "assign")}
                            <select
                              className="ml-1 rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-slate-800"
                              value={selectedAssignee}
                              disabled={busyId === ticket.publicId}
                              onChange={(event) => {
                                const assigneeId = event.target.value;
                                setChoices((current) => ({ ...current, [ticket.publicId]: assigneeId }));
                                if (ticket.status === "IN_PROGRESS") patchTicket(ticket.publicId, { assigneeId });
                              }}
                              data-testid={`assign-${ticket.publicId}`}
                            >
                              {staff.map((member) => (
                                <option key={member.id} value={member.id}>
                                  {member.name}
                                </option>
                              ))}
                            </select>
                          </label>
                        ) : (
                          <span className="text-[11px] font-semibold text-slate-500">
                            {ticket.assignee ? `${t(lang, "assign")}: ${ticket.assignee.name}` : ""}
                          </span>
                        )}
                        {ticket.status === "NEW" ? (
                          <button type="button" className="btn-blue px-3 py-1.5 text-xs" disabled={busyId === ticket.publicId || !selectedAssignee} onClick={() => patchTicket(ticket.publicId, { status: "IN_PROGRESS", assigneeId: selectedAssignee })} data-testid={`advance-${ticket.publicId}`}>
                            {t(lang, "claim")}
                          </button>
                        ) : null}
                        {ticket.status === "IN_PROGRESS" ? (
                          <button type="button" className="btn-green px-3 py-1.5 text-xs" disabled={busyId === ticket.publicId} onClick={() => patchTicket(ticket.publicId, { status: "DONE" })} data-testid={`advance-${ticket.publicId}`}>
                            {t(lang, "markDone")}
                          </button>
                        ) : null}
                        {ticket.status === "DONE" ? <span className="text-xs font-bold text-emerald-600">{t(lang, "completed")} ✓</span> : null}
                      </div>
                    </article>
                  );
                })
              )}
            </div>
            <p className="mt-3 text-[11px] font-semibold text-slate-400">
              <span className="mr-1 inline-block h-1.5 w-1.5 rounded-full bg-wu-green" />
              {t(lang, "live")}
              {updatedAt ? ` · ${t(lang, "justUpdated")} ${updatedAt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}` : ""}
            </p>
          </div>
        </section>

        <aside className="space-y-3 lg:col-span-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="text-sm font-extrabold">{t(lang, "simulator")}</h2>
            <p className="mt-1 text-xs text-slate-500">{t(lang, "webhookNote")}</p>
            {unlocked ? null : (
              <p className="mt-2 text-xs font-semibold text-slate-600">
                {lang === "es" ? "Abre gerencia para registrar visitas y puntos." : "Open the manager booth to record visits and points."}
              </p>
            )}
            <label className="mt-3 block text-xs font-semibold text-slate-700">
              {lang === "es" ? "Placa del cliente" : "Customer plate"}
              <input className="field mt-1 uppercase" value={plate} onChange={(event) => setPlate(event.target.value)} placeholder="TX-WUP8405" data-testid="sim-plate" />
            </label>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" className="btn-blue text-xs" disabled={!unlocked || busyId === "visit" || plate.trim().length < 2} onClick={() => simulate("visit")} data-testid="sim-visit">
                {t(lang, "tunnel")}
              </button>
              <button type="button" className="btn-green text-xs" disabled={!unlocked || busyId === "renewal" || plate.trim().length < 2} onClick={() => simulate("renewal")} data-testid="sim-renewal">
                {t(lang, "renewal")}
              </button>
              <button type="button" className="btn-ghost text-xs" disabled={!unlocked || busyId === "referral" || plate.trim().length < 2} onClick={() => simulate("referral")} data-testid="sim-referral">
                {t(lang, "referral")}
              </button>
            </div>
            {notice ? <p className="mt-3 rounded-xl bg-emerald-50 px-3 py-2 text-xs text-emerald-900" data-testid="sim-notice">{notice}</p> : null}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="text-sm font-extrabold">{t(lang, "rulesTitle")}</h2>
            <div className="mt-3 grid gap-3 text-xs">
              <div className="space-y-1 rounded-xl border border-slate-200 p-3">
                <div className="font-bold">{t(lang, "tierRules")}</div>
                <p className="text-slate-600" data-testid="rule-tier">{rule}</p>
              </div>
              <div className="space-y-1 rounded-xl border border-slate-200 p-3">
                <div className="font-bold">{t(lang, "saveRules")}</div>
                <p className="text-slate-600" data-testid="rule-saves">
                  {(["50", "30", "15"] as const).map((key, index) => (
                    <span key={key}>
                      {index > 0 ? " • " : ""}
                      {key}% Off
                    </span>
                  ))}
                </p>
              </div>
            </div>
            <div className="mt-3 border-t border-slate-100 pt-3 text-xs text-slate-600">
              <strong>{t(lang, "recentEvents")}</strong>
              {events.length === 0 ? <p className="mt-1">{t(lang, "noEvents")}</p> : null}
              <ul className="mt-1 list-disc space-y-1 pl-4" data-testid="event-feed">
                {events.slice(0, 8).map((event) => (
                  <li key={event.id}>
                    {new Date(event.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} — {event.message}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </aside>
      </main>
      )}
    </div>
  );
}
