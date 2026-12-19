"use client";

import { useMemo, useState } from "react";
import { ALERTS, SCENTS, SUPPLIES, type AlertId, type Lang, type Scent, type SupplyId } from "@/lib/constants";
import {
  DETAIL_ADDONS,
  DETAIL_BUNDLES,
  isExpressMember,
  memberPctLabel,
  moneyLabel,
  quoteDetailOrder,
  type DetailAddonId,
  type DetailBundleId,
} from "@/lib/detailMenu";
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
  onDetailCheckout,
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
  onDetailCheckout: (selection: { bundleId: DetailBundleId | null; addonIds: DetailAddonId[] }) => void;
}) {
  const express = isExpressMember(customer.tier, customer.membershipStatus);
  const [bundleId, setBundleId] = useState<DetailBundleId | null>(null);
  const [addonIds, setAddonIds] = useState<DetailAddonId[]>([]);
  const [addonTab, setAddonTab] = useState<"interior" | "exterior">("interior");

  const quote = useMemo(
    () => quoteDetailOrder({ bundleId, addonIds, expressMember: express }),
    [bundleId, addonIds, express],
  );

  function toggleBundle(id: DetailBundleId) {
    setBundleId((current) => (current === id ? null : id));
  }

  function toggleAddon(id: DetailAddonId) {
    setAddonIds((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  }

  function requestDetail() {
    if (!bundleId && addonIds.length === 0) return;
    onDetailCheckout({ bundleId, addonIds });
  }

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

      <div className="card space-y-3" data-testid="detail-your-way">
        <div className="space-y-1">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-sm font-black text-wu-navy">{t(lang, "detailsTitle")}</div>
              <div className="text-xs font-semibold italic text-wu-blue">{t(lang, "detailTagline")}</div>
            </div>
            <span className="shrink-0 text-[11px] font-bold text-emerald-700">{express ? t(lang, "earns2x") : t(lang, "earns1x")}</span>
          </div>
          <p className="text-[11px] leading-snug text-slate-500">{t(lang, "detailSubtitle")}</p>
        </div>

        <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-semibold leading-snug text-amber-950" data-testid="detail-launch-banner">
          {t(lang, "detailLaunchBanner")}
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-[11px] font-semibold leading-snug text-emerald-950" data-testid="detail-member-vip">
          {t(lang, "detailMemberVip")}
        </div>

        <div className="space-y-2">
          <div className="text-xs font-extrabold text-wu-navy">{t(lang, "detailBundlesTitle")}</div>
          <div className="space-y-2">
            {DETAIL_BUNDLES.map((bundle) => {
              const selected = bundleId === bundle.id;
              return (
                <button
                  key={bundle.id}
                  type="button"
                  onClick={() => toggleBundle(bundle.id)}
                  data-testid={`detail-bundle-${bundle.id}`}
                  className={selected ? "w-full rounded-xl border-2 border-wu-blue bg-sky-50 p-3 text-left" : "w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-left hover:border-wu-blue"}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-extrabold text-slate-900">{serviceName(bundle.id, lang)}</span>
                        {bundle.popular ? (
                          <span className="rounded-md bg-wu-green px-1.5 py-0.5 text-[10px] font-extrabold text-slate-950">{t(lang, "detailMostPopular")}</span>
                        ) : null}
                        {bundle.save > 0 ? (
                          <span className="rounded-md bg-white px-1.5 py-0.5 text-[10px] font-bold text-emerald-800 ring-1 ring-emerald-200">
                            {t(lang, "detailSaveAmount", { amount: bundle.save.toFixed(2) })}
                          </span>
                        ) : null}
                      </div>
                      <div className="mt-1 text-[11px] leading-snug text-slate-500">
                        {bundle.includes.map((id) => serviceName(id, lang)).join(" · ")}
                      </div>
                      <div className="mt-1.5 text-[11px] font-bold text-wu-blue">
                        {t(lang, "detailMembersSave", {
                          pct: memberPctLabel(bundle.memberDiscount),
                          price: bundle.memberPrice.toFixed(2),
                        })}
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <div className="text-sm font-black text-wu-navy">{moneyLabel(express ? bundle.memberPrice : bundle.price)}</div>
                      {express ? <div className="text-[10px] font-semibold text-slate-400 line-through">{moneyLabel(bundle.price)}</div> : null}
                      <div className={`mt-1 text-[10px] font-bold ${selected ? "text-wu-blue" : "text-slate-500"}`}>
                        {selected ? t(lang, "detailSelected") : t(lang, "detailAdd")}
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-extrabold text-wu-navy">{t(lang, "detailBuildTitle")}</div>
            <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-[11px] font-bold">
              <button type="button" className={addonTab === "interior" ? "rounded-md bg-wu-blue px-2.5 py-1 text-white" : "rounded-md px-2.5 py-1 text-slate-600"} onClick={() => setAddonTab("interior")} data-testid="detail-tab-interior">
                {t(lang, "detailInterior")}
              </button>
              <button type="button" className={addonTab === "exterior" ? "rounded-md bg-wu-blue px-2.5 py-1 text-white" : "rounded-md px-2.5 py-1 text-slate-600"} onClick={() => setAddonTab("exterior")} data-testid="detail-tab-exterior">
                {t(lang, "detailExterior")}
              </button>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-1.5">
            {DETAIL_ADDONS.filter((item) => item.group === addonTab).map((addon) => {
              const selected = addonIds.includes(addon.id);
              const line = quote.lines.find((entry) => entry.id === addon.id && entry.kind === "addon");
              const showPrice = line ? line.charged : express ? Math.round(addon.price * 0.9 * 100) / 100 : addon.price;
              return (
                <button
                  key={addon.id}
                  type="button"
                  onClick={() => toggleAddon(addon.id)}
                  data-testid={`detail-addon-${addon.id}`}
                  className={selected ? "flex w-full items-center justify-between gap-2 rounded-xl border-2 border-wu-green bg-emerald-50 px-3 py-2.5 text-left" : "flex w-full items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-left hover:border-wu-blue"}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900">{serviceName(addon.id, lang)}</div>
                    <div className="truncate text-[11px] text-slate-500">{serviceDesc(addon.id, lang)}</div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="text-xs font-extrabold text-wu-navy">{moneyLabel(showPrice)}</div>
                    {express || ("launchPrice" in addon && addon.launchPrice) ? (
                      <div className="text-[10px] font-semibold text-slate-400 line-through">{moneyLabel(addon.price)}</div>
                    ) : null}
                    <div className={`text-[10px] font-bold ${selected ? "text-emerald-800" : "text-slate-500"}`}>
                      {selected ? t(lang, "detailRemove") : t(lang, "detailAdd")}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="sticky bottom-0 space-y-2 rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
          <div className="flex items-end justify-between gap-2">
            <div>
              <div className="text-[11px] font-semibold text-slate-500">{t(lang, "detailEstimate")}</div>
              <div className="text-lg font-black text-wu-navy" data-testid="detail-estimate-total">
                {moneyLabel(quote.total)}
              </div>
              {quote.memberSavings > 0 ? (
                <div className="text-[11px] font-bold text-emerald-700" data-testid="detail-member-savings">
                  {t(lang, "detailMemberSavings", { amount: quote.memberSavings.toFixed(2) })}
                </div>
              ) : null}
              {quote.launchSavings > 0 ? (
                <div className="text-[11px] font-semibold text-amber-800">{t(lang, "detailLaunchSavings", { amount: quote.launchSavings.toFixed(2) })}</div>
              ) : null}
            </div>
            <div className="text-right text-[11px] font-bold text-emerald-700">+{quote.pointsEstimate} pts</div>
          </div>
          <button
            type="button"
            className="btn-green w-full text-xs"
            disabled={busy || (!bundleId && addonIds.length === 0)}
            onClick={requestDetail}
            data-testid="detail-request"
          >
            {bundleId || addonIds.length ? t(lang, "detailRequest") : t(lang, "detailNeedSelection")}
          </button>
          <p className="text-[10px] leading-snug text-slate-500">{t(lang, "detailFinePrint")}</p>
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
