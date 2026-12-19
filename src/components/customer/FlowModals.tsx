"use client";

import { useState } from "react";
import { PORTAL_URL, SAVE_REASONS, dollarsFromCents, formatWholeOrMoney, money, type Lang, type SaveReason } from "@/lib/constants";
import { reasonLabel } from "@/lib/copy";
import { t } from "@/lib/i18n";
import { presentOffer, type OfferSpec } from "@/lib/retention";
import type { CustomerDTO } from "@/lib/types";

export function CheckoutModal({
  customer,
  lang,
  lines,
  total,
  memberSavings,
  pointsEstimate,
  parked,
  location,
  busy,
  onClose,
  onPay,
}: {
  customer: CustomerDTO;
  lang: Lang;
  lines: { id: string; label: string; charged: number; listPrice: number; memberDiscounted: boolean }[];
  total: number;
  memberSavings: number;
  pointsEstimate: number;
  parked: boolean;
  location: string;
  busy: boolean;
  onClose: () => void;
  onPay: () => void;
}) {
  const mult = customer.tier === "EXPRESS" ? 2 : 1;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/70 p-4 sm:items-center" role="dialog" aria-modal="true">
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-2xl">
        <div className="flex items-center justify-between bg-wu-navy p-4 text-white">
          <div>
            <div className="text-xs font-semibold text-sky-200">{t(lang, "paidOnDemand")}</div>
            <h3 className="text-base font-extrabold">{t(lang, "detailsTitle")}</h3>
          </div>
          <button type="button" className="rounded-lg bg-white/15 px-2.5 py-1 text-xs" onClick={onClose}>
            {t(lang, "close")}
          </button>
        </div>
        <div className="space-y-3 p-4 text-sm">
          <div className="space-y-1.5 rounded-xl bg-slate-100 p-3 text-xs">
            {lines.map((line) => (
              <div key={line.id} className="flex justify-between gap-3">
                <span className="min-w-0 truncate text-slate-700">{line.label}</span>
                <strong className="shrink-0">${line.charged.toFixed(2)}</strong>
              </div>
            ))}
            <div className="flex justify-between gap-3 border-t border-slate-200 pt-1.5"><span className="text-slate-600">{t(lang, "location")}</span><strong>{location}</strong></div>
            <div className="flex justify-between gap-3"><span className="text-slate-600">{t(lang, "loyaltyEarned", { mult })}</span><strong className="text-emerald-700">+{pointsEstimate} pts</strong></div>
            {memberSavings > 0 ? (
              <div className="flex justify-between gap-3 text-emerald-800">
                <span>{t(lang, "detailMemberPriceApplied")}</span>
                <strong>−${memberSavings.toFixed(2)}</strong>
              </div>
            ) : null}
            <div className="flex justify-between gap-3 border-t border-slate-200 pt-1 text-sm"><span className="font-bold">{t(lang, "totalDue")}</span><strong className="text-wu-blue">${total.toFixed(2)}</strong></div>
          </div>
          {!customer.enrolled ? <p className="text-xs text-amber-800">{t(lang, "pointsAfterEnroll")}</p> : null}
          <p className="text-xs text-slate-600">
            {lang === "es"
              ? "Esto avisa al equipo. El pago se hace en el portal Micrologic, y los puntos se suman cuando el personal marca el servicio como terminado."
              : "This alerts the team. Payment is completed in the Micrologic portal, and points are added after staff marks the service done."}
          </p>
          <a href={PORTAL_URL} target="_blank" rel="noopener noreferrer" className="btn-blue block w-full text-center text-xs">
            {lang === "es" ? "Abrir portal Micrologic" : "Open Micrologic portal"} ↗
          </a>
          <button type="button" className="btn-green w-full" disabled={busy} onClick={onPay} data-testid="pay-detail">
            {lang === "es" ? "Pedir estos servicios" : "Request these services"}
          </button>
        </div>
      </div>
    </div>
  );
}

export function CancelModal({
  customer,
  lang,
  step,
  offers,
  offerIndex,
  busy,
  onClose,
  onStart,
  onAccept,
  onDecline,
  onConfirm,
}: {
  customer: CustomerDTO;
  lang: Lang;
  step: "reason" | "offer" | "final";
  offers: OfferSpec[];
  offerIndex: number;
  busy: boolean;
  onClose: () => void;
  onStart: (reason: SaveReason) => void;
  onAccept: (newPlate?: string) => void;
  onDecline: () => void;
  onConfirm: () => void;
}) {
  const [reason, setReason] = useState<SaveReason>("price");
  const [newPlate, setNewPlate] = useState("");
  const total = formatWholeOrMoney(customer.monthlyWashes * dollarsFromCents(customer.singleWashPriceCents));
  const plan = money(customer.planPriceCents);
  const offer = offers[offerIndex] ? presentOffer(offers[offerIndex], lang) : null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/70 p-4 sm:items-center" role="dialog" aria-modal="true">
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-2xl">
        {step === "reason" ? (
          <>
            <div className="flex items-center justify-between bg-wu-navy p-4 text-white">
              <div>
                <div className="text-xs font-semibold text-sky-200">{t(lang, "beforeYouGo")}</div>
                <h3 className="text-base font-extrabold">{t(lang, "manageOrCancel")}</h3>
              </div>
              <button type="button" className="rounded-lg bg-white/15 px-2.5 py-1 text-xs" onClick={onClose}>{t(lang, "close")}</button>
            </div>
            <div className="space-y-3 p-4 text-sm">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-950">
                <strong>{t(lang, "valueLead")} </strong>
                {t(lang, "valueBody", { washes: customer.monthlyWashes, total, plan })}
              </div>
              <label className="block text-xs font-bold text-slate-700">
                {t(lang, "whyLeaving")}
                <select className="field mt-1 font-semibold" value={reason} onChange={(event) => setReason(event.target.value as SaveReason)} data-testid="cancel-reason">
                  {SAVE_REASONS.map((item) => (
                    <option key={item} value={item}>{reasonLabel(item, lang)}</option>
                  ))}
                </select>
              </label>
              <div className="rounded-xl bg-slate-100 p-2.5 text-xs text-slate-600">
                {t(lang, "annualLeft")}:{" "}
                {(["50", "30", "15"] as const).map((key, index) => (
                  <span key={key}>
                    {index > 0 ? " • " : ""}
                    <strong>{key}% Off:</strong> {customer.annualOffers[key].used ? t(lang, "used") : t(lang, "available")}
                  </span>
                ))}
              </div>
              <button type="button" className="btn-blue w-full" disabled={busy} onClick={() => onStart(reason)} data-testid="continue-cancel">
                {t(lang, "continue")}
              </button>
            </div>
          </>
        ) : null}

        {step === "offer" && offer ? (
          <>
            <div className="flex items-center justify-between bg-wu-navy p-4 text-white">
              <div>
                <div className="text-xs font-bold text-wu-green">{t(lang, "saveProgress", { index: offerIndex + 1, total: offers.length })}</div>
                <h3 className="text-base font-extrabold">{t(lang, "waitKeep")}</h3>
              </div>
              <button type="button" className="rounded-lg bg-white/15 px-2.5 py-1 text-xs" onClick={onClose}>{t(lang, "keepPlan")}</button>
            </div>
            <div className="space-y-3 p-4">
              <div className="space-y-1.5 rounded-2xl border-2 border-wu-green bg-emerald-50/80 p-4" data-testid="save-offer">
                <span className="inline-block rounded-full bg-wu-green px-2.5 py-0.5 text-[11px] font-extrabold text-slate-950">{offer.badge}</span>
                <h4 className="text-base font-extrabold">{offer.title}</h4>
                <p className="text-xs leading-relaxed text-slate-700">{offer.desc}</p>
              </div>
              {offer.kind === "transfer" ? (
                <input className="field uppercase" placeholder={t(lang, "newPlate")} value={newPlate} onChange={(event) => setNewPlate(event.target.value)} data-testid="transfer-plate" />
              ) : null}
              <button type="button" className="btn-green w-full" disabled={busy} onClick={() => onAccept(newPlate)} data-testid="accept-offer">
                {offer.actionText}
              </button>
              <button type="button" className="w-full rounded-xl border border-slate-300 py-2.5 text-xs font-semibold text-slate-600" disabled={busy} onClick={onDecline} data-testid="decline-offer">
                {offerIndex + 1 < offers.length ? t(lang, "declineContinue") : t(lang, "declineFinal")}
              </button>
            </div>
          </>
        ) : null}

        {step === "final" ? (
          <>
            <div className="flex items-center justify-between bg-rose-900 p-4 text-white">
              <div>
                <div className="text-xs font-semibold text-rose-200">{t(lang, "allAttempts")}</div>
                <h3 className="text-base font-extrabold">{t(lang, "confirmTitle")}</h3>
              </div>
              <button type="button" className="rounded-lg bg-white/15 px-2.5 py-1 text-xs" onClick={onClose}>{t(lang, "neverMind")}</button>
            </div>
            <div className="space-y-3 p-4 text-xs text-slate-700">
              <p>{t(lang, "confirmBody")}</p>
              <button type="button" className="w-full rounded-xl bg-rose-600 py-3 text-sm font-extrabold text-white" disabled={busy} onClick={onConfirm} data-testid="confirm-cancel">
                {t(lang, "confirmCancel")}
              </button>
              <button type="button" className="w-full rounded-xl bg-slate-100 py-2.5 text-xs font-bold text-slate-800" onClick={onClose}>
                {t(lang, "keepMembership")}
              </button>
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}
