"use client";

import { PLANS, PLANS_URL, PORTAL_URL, planPriceLabel, type Lang } from "@/lib/constants";
import { planName } from "@/lib/copy";
import { membershipLabel, t, tierLabel } from "@/lib/i18n";
import type { CustomerDTO } from "@/lib/types";

export function AccountPanel({ customer, lang, onCancel }: { customer: CustomerDTO; lang: Lang; onCancel: () => void }) {
  const express = customer.tier === "EXPRESS";
  const plan = customer.planName
    ? `${customer.planName} ($${ (customer.planPriceCents / 100).toFixed(2) }${lang === "es" ? "/mes" : "/mo"})`
    : t(lang, "nonePlan");
  return (
    <div className="space-y-3">
      <div className="card space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-xs text-slate-500">{t(lang, "loyaltyTier")}</div>
            <div className="text-sm font-extrabold text-wu-navy">{tierLabel(lang, customer.tier === "NEW" && customer.enrolled ? "REWARDS" : customer.tier)}</div>
          </div>
          <span className={express ? "rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-extrabold text-emerald-800" : "rounded-full bg-sky-100 px-2.5 py-1 text-[11px] font-extrabold text-sky-800"} data-testid="membership-status">
            {express ? membershipLabel(lang, customer.membershipStatus) : t(lang, "freeTier")}
          </span>
        </div>
        <div className="space-y-1 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
          <div className="flex justify-between gap-3">
            <span className="text-slate-500">{t(lang, "vehiclePlate")}</span>
            <strong>{customer.plate || "—"}</strong>
          </div>
          <div className="flex justify-between gap-3">
            <span className="text-slate-500">{t(lang, "unlimitedPlan")}</span>
            <strong className="text-right">{express ? plan : t(lang, "nonePlan")}</strong>
          </div>
          <div className="flex justify-between gap-3">
            <span className="text-slate-500">{t(lang, "billingSystem")}</span>
            <strong>Micrologic WashAssist</strong>
          </div>
          {customer.phone ? (
            <div className="flex justify-between gap-3">
              <span className="text-slate-500">{lang === "es" ? "Teléfono" : "Phone"}</span>
              <strong>{customer.phone}</strong>
            </div>
          ) : null}
        </div>
        {customer.lastRetentionNote ? (
          <p className="rounded-xl bg-emerald-50 px-3 py-2 text-xs text-emerald-950">
            <strong>{t(lang, "offerNote")}: </strong>
            {customer.lastRetentionNote}
          </p>
        ) : null}
        {customer.membershipStatus === "PAUSED" ? <p className="text-xs font-semibold text-sky-800">{t(lang, "pausedNote")}</p> : null}
        {customer.membershipStatus === "CANCELLED" ? <p className="text-xs font-semibold text-rose-700">{t(lang, "cancelledNote")}</p> : null}
        <a href={PORTAL_URL} target="_blank" rel="noopener noreferrer" className="btn-blue block w-full text-center text-xs">
          {express ? t(lang, "managePortal") : t(lang, "joinPortalBtn")} ↗
        </a>
        {express && customer.membershipStatus !== "CANCELLED" ? (
          <button type="button" className="w-full rounded-xl border border-rose-300 py-2.5 text-xs font-bold text-rose-700 hover:bg-rose-50" onClick={onCancel} data-testid="cancel-membership">
            {t(lang, "cancelMembership")} ({t(lang, "cancelHint")})
          </button>
        ) : null}
      </div>

      <div className="card space-y-1.5 text-xs text-slate-600">
        <div className="font-extrabold text-wu-navy">
          <a href={PLANS_URL} target="_blank" rel="noopener noreferrer" className="hover:underline">
            {t(lang, "plansHeading")} (washuptx.com/carwash)
          </a>
        </div>
        {PLANS.map((item) => (
          <div key={item.id} className="flex justify-between gap-3">
            <span>{planName(item.id, lang)}</span>
            <strong>{planPriceLabel(item.monthlyCents, item.singleCents, lang)}</strong>
          </div>
        ))}
      </div>
    </div>
  );
}
