"use client";

import { BAY_ITEMS, type Lang } from "@/lib/constants";
import type { BayDTO, NoticeDTO } from "@/lib/types";

export function BayCard({
  lang,
  bayNumber,
  bay,
  notices,
  busy,
  onCheckIn,
  onLeave,
  onTip,
  onDismiss,
}: {
  lang: Lang;
  bayNumber: number;
  bay: BayDTO | null;
  notices: NoticeDTO[];
  busy: boolean;
  onCheckIn: () => void;
  onLeave: () => void;
  onTip: (cents: number) => void;
  onDismiss: (id: string) => void;
}) {
  const es = lang === "es";
  const dollars = bay ? (bay.tipCents / 100).toFixed(2) : "0.00";
  return (
    <div className="space-y-3">
      {notices.map((notice) => (
        <div key={notice.id} className="rounded-2xl border border-rose-300 bg-rose-50 p-3 text-rose-950" role="alert" data-testid="missing-notice">
          <div className="text-xs font-extrabold">{es ? "Falta un artículo de tu bahía" : "An item from your bay is missing"}</div>
          <ul className="mt-2 space-y-1 text-xs">
            {notice.items.map((item) => (
              <li key={`${notice.id}-${item.key}-${item.note}`}>
                <strong>{item.label}</strong>
                {item.note ? ` — ${item.note}` : ""}
              </li>
            ))}
          </ul>
          <button type="button" className="btn-ghost mt-2 text-xs" disabled={busy} onClick={() => onDismiss(notice.id)}>
            {es ? "Entendido" : "Got it"}
          </button>
        </div>
      ))}
      <div className="card space-y-2" data-testid="bay-card">
        <div className="text-xs font-extrabold text-wu-navy">{es ? "Tu bahía" : "Your bay"}</div>
        {!bay ? (
          <>
            <p className="text-xs text-slate-600">
              {es ? `Regístrate en la bahía #${bayNumber} y te asignamos un encargado.` : `Check in at bay #${bayNumber} and we assign an attendant.`}
            </p>
            <button type="button" className="btn-blue w-full" disabled={busy} onClick={onCheckIn} data-testid="bay-checkin">
              {es ? "Estoy en esta bahía" : "I'm in this bay"}
            </button>
          </>
        ) : (
          <>
            <p className="text-sm font-bold" data-testid="bay-attendant">
              {es ? "Tu encargado" : "Your bay attendant"}: {bay.attendant?.name ?? (es ? "en camino" : "assigning now")}
            </p>
            <p className="text-xs text-slate-500">
              {es ? "Bahía" : "Bay"} #{bay.bay}
              {bay.status === "DEPARTED" ? (es ? " · saliste, están revisando los artículos" : " · you left, items are being checked") : ""}
            </p>
            {bay.items.length > 0 ? (
              <ul className="space-y-1 text-xs text-slate-700">
                {bay.items.map((item) => (
                  <li key={item.id}>
                    {item.label}
                    {item.status === "OUT" ? "" : ` · ${item.status === "MISSING" ? (es ? "falta" : "missing") : es ? "devuelto" : "returned"}`}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-slate-500">{es ? "Todavía no hay artículos prestados." : "No loaned items yet."}</p>
            )}
            {bay.status === "ACTIVE" && bay.attendant ? (
              <div className="flex flex-wrap gap-2">
                {[200, 500, 1000].map((cents) => (
                  <button key={cents} type="button" className="btn-green px-3 py-2 text-xs" disabled={busy} onClick={() => onTip(cents)} data-testid={`tip-${cents}`}>
                    {es ? "Propina" : "Tip"} ${(cents / 100).toFixed(0)}
                  </button>
                ))}
              </div>
            ) : null}
            {bay.tipCents > 0 ? <p className="text-xs font-semibold text-emerald-800">{es ? "Propina enviada" : "Tip sent"}: ${dollars}</p> : null}
            {bay.status === "ACTIVE" ? (
              <button type="button" className="btn-ghost w-full" disabled={busy} onClick={onLeave} data-testid="bay-leave">
                {es ? "Listo / Salgo de la bahía" : "Done / Leaving bay"}
              </button>
            ) : null}
          </>
        )}
        <p className="text-[11px] text-slate-400">
          {es ? "Artículos que puedes pedir" : "Items you can request"}: {BAY_ITEMS.map((item) => item.label).slice(0, 5).join(", ")}
        </p>
      </div>
    </div>
  );
}
