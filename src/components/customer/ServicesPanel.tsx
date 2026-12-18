"use client";

import { ALERTS, DETAILS, SCENTS, SUPPLIES, type AlertId, type DetailId, type Lang, type Scent, type SupplyId } from "@/lib/constants";
import { alertShort, customerStatus, formatLocation, formatTicketTitle, scentLabel, serviceDesc, serviceName, supplyName, supplySubtitle, timeAgo } from "@/lib/copy";
import { t } from "@/lib/i18n";
import type { CustomerDTO } from "@/lib/types";

export function ServicesPanel({
  customer,
  lang,
  parked,
  bay,
  make,
  color,
  scent,
  busy,
  onParked,
  onBay,
  onMake,
  onColor,
  onScent,
  onSupply,
  onAlert,
  onDetail,
}: {
  customer: CustomerDTO;
  lang: Lang;
  parked: boolean;
  bay: number;
  make: string;
  color: string;
  scent: Scent;
  busy: boolean;
  onParked: (parked: boolean) => void;
  onBay: (bay: number) => void;
  onMake: (value: string) => void;
  onColor: (value: string) => void;
  onScent: (value: Scent) => void;
  onSupply: (id: SupplyId) => void;
  onAlert: (id: AlertId) => void;
  onDetail: (id: DetailId) => void;
}) {
  const express = customer.tier === "EXPRESS";
  return (
    <div className="space-y-3">
      <div className="card space-y-2.5">
        <div className="text-xs font-extrabold text-wu-navy">{t(lang, "bayQuestion")}</div>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" className={parked ? "rounded-xl bg-wu-blue py-2 text-xs font-bold text-white" : "rounded-xl border border-slate-200 bg-slate-50 py-2 text-xs font-bold text-slate-700"} onClick={() => onParked(true)}>
            {t(lang, "parkedYes")}
          </button>
          <button type="button" className={!parked ? "rounded-xl bg-wu-blue py-2 text-xs font-bold text-white" : "rounded-xl border border-slate-200 bg-slate-50 py-2 text-xs font-bold text-slate-700"} onClick={() => onParked(false)} data-testid="parked-no">
            {t(lang, "parkedNo")}
          </button>
        </div>
        {parked ? (
          <div>
            <div className="mb-1.5 text-xs text-slate-500">{t(lang, "selectBay")}</div>
            <div className="grid grid-cols-6 gap-1.5">
              {Array.from({ length: 12 }, (_, index) => index + 1).map((number) => (
                <button key={number} type="button" onClick={() => onBay(number)} className={bay === number ? "rounded-lg border border-wu-blue bg-wu-blue py-1.5 text-xs font-bold text-white" : "rounded-lg border border-slate-200 bg-slate-50 py-1.5 text-xs font-bold text-slate-700"} data-testid={`bay-${number}`}>
                  #{number}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            <label className="text-xs text-slate-500">
              {t(lang, "carMake")}
              <input className="field mt-1" value={make} onChange={(event) => onMake(event.target.value)} placeholder="Honda Accord" data-testid="car-make" />
            </label>
            <label className="text-xs text-slate-500">
              {t(lang, "carColor")}
              <input className="field mt-1" value={color} onChange={(event) => onColor(event.target.value)} placeholder="White" data-testid="car-color" />
            </label>
          </div>
        )}
      </div>

      <div className="card space-y-2">
        <div className="text-xs font-extrabold text-wu-navy">{t(lang, "suppliesTitle")}</div>
        <div className="grid grid-cols-2 gap-2">
          {SUPPLIES.filter((id) => id !== "fragrance").map((id) => (
            <button key={id} type="button" disabled={busy} onClick={() => onSupply(id)} className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-left hover:border-wu-blue" data-testid={`supply-${id}`}>
              <div className="text-xs font-bold">{supplyName(id, lang)}</div>
              <div className="text-xs text-slate-500">{supplySubtitle(id, lang)}</div>
            </button>
          ))}
        </div>
        <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-bold">{t(lang, "fragrance")}</div>
            <select className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs" value={scent} onChange={(event) => onScent(event.target.value as Scent)} aria-label={t(lang, "fragrance")}>
              {SCENTS.map((option) => (
                <option key={option} value={option}>
                  {scentLabel(option, lang)}
                </option>
              ))}
            </select>
          </div>
          <button type="button" className="btn-blue w-full text-xs" disabled={busy} onClick={() => onSupply("fragrance")} data-testid="supply-fragrance">
            {parked ? t(lang, "bringToBay", { bay }) : t(lang, "bringToCar")}
          </button>
        </div>
      </div>

      <div className="card space-y-2">
        <div className="text-xs font-extrabold text-wu-navy">{t(lang, "alertsTitle")}</div>
        <div className="grid grid-cols-3 gap-2">
          {ALERTS.map((id) => (
            <button key={id} type="button" disabled={busy} onClick={() => onAlert(id)} className={id === "vacuum" ? "rounded-xl border border-rose-200 bg-rose-50 p-2 text-center text-[11px] font-bold text-rose-900" : "rounded-xl border border-amber-200 bg-amber-50 p-2 text-center text-[11px] font-bold text-amber-900"} data-testid={`alert-${id}`}>
              {id === "towels" ? "🧺 " : id === "vacuum" ? "🔌 " : "🗑️ "}
              {alertShort(id, lang)}
            </button>
          ))}
        </div>
      </div>

      <div className="card space-y-2">
        <div className="flex items-center justify-between">
          <div className="text-xs font-extrabold text-wu-navy">{t(lang, "detailsTitle")}</div>
          <span className="text-xs font-bold text-emerald-700">{express ? t(lang, "earns2x") : t(lang, "earns1x")}</span>
        </div>
        <div className="space-y-1.5">
          {DETAILS.map((detail) => (
            <div key={detail.id} className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 p-2.5 text-xs">
              <div className="min-w-0">
                <div className="font-bold">{serviceName(detail.id, lang)}</div>
                <div className="truncate text-slate-500">{serviceDesc(detail.id, lang)}</div>
              </div>
              <button type="button" className="btn-green shrink-0 px-3 py-1.5 text-xs" onClick={() => onDetail(detail.id)} data-testid={`detail-${detail.id}`}>
                ${detail.price}
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="text-xs font-bold text-slate-600">{t(lang, "activeRequests")}</div>
        {customer.tickets.length === 0 ? <p className="text-xs text-slate-500">{t(lang, "emptyRequests")}</p> : null}
        {customer.tickets.slice(0, 4).map((ticket) => (
          <div key={ticket.publicId} className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-2.5 text-xs" data-testid={`customer-ticket-${ticket.publicId}`}>
            <div className="min-w-0">
              <div className="truncate font-bold">{formatTicketTitle(lang, ticket.titleKey, ticket.titleParams)}</div>
              <div className="truncate text-slate-500">
                {formatLocation(lang, ticket.locationKey, ticket.locationParams)}
                {ticket.assignee ? ` • ${ticket.assignee.name}` : ""} • {timeAgo(ticket.createdAt, lang)}
              </div>
            </div>
            <span className={ticket.status === "DONE" ? "shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 font-bold text-emerald-800" : ticket.status === "IN_PROGRESS" ? "shrink-0 rounded-full bg-sky-100 px-2 py-0.5 font-bold text-sky-800" : "shrink-0 rounded-full bg-amber-100 px-2 py-0.5 font-bold text-amber-800"}>
              {customerStatus(lang, ticket.status)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
