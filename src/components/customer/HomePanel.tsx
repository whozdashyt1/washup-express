"use client";

import { useState } from "react";
import { PLANS_URL, PORTAL_URL, type Lang } from "@/lib/constants";
import { membershipLabel, t } from "@/lib/i18n";
import type { CustomerDTO } from "@/lib/types";
import { QrMark } from "../Logo";

export function HomePanel({
  customer,
  lang,
  busy,
  onEnroll,
  onTab,
}: {
  customer: CustomerDTO;
  lang: Lang;
  busy: boolean;
  onEnroll: (phone: string, plate: string) => void;
  onTab: (tab: "services" | "rewards") => void;
}) {
  const [phone, setPhone] = useState("832-555-0192");
  const [plate, setPlate] = useState("TX-NEW26");
  const express = customer.tier === "EXPRESS";
  const guest = !customer.enrolled;
  const locale = lang === "es" ? "es-MX" : "en-US";

  return (
    <div className="space-y-3">
      {guest ? (
        <div className="space-y-3 rounded-2xl bg-gradient-to-br from-wu-blue to-wu-navy p-4 text-white shadow">
          <span className="inline-block rounded-full bg-wu-green px-2.5 py-0.5 text-[11px] font-extrabold text-slate-950">{t(lang, "firstTime")}</span>
          <h2 className="text-base font-extrabold leading-snug">{t(lang, "freeWashTitle")}</h2>
          <p className="text-xs text-sky-100">{t(lang, "freeWashSub")}</p>
          <div className="space-y-2 rounded-xl bg-white/10 p-3">
            <input className="field" inputMode="tel" aria-label={t(lang, "phonePlaceholder")} placeholder={t(lang, "phonePlaceholder")} value={phone} onChange={(event) => setPhone(event.target.value)} data-testid="enroll-phone" />
            <input className="field uppercase" aria-label={t(lang, "platePlaceholder")} placeholder={t(lang, "platePlaceholder")} value={plate} onChange={(event) => setPlate(event.target.value)} data-testid="enroll-plate" />
            <button type="button" className="btn-green w-full" disabled={busy} onClick={() => onEnroll(phone, plate)} data-testid="enroll-submit">
              {t(lang, "claimFreeWash")}
            </button>
          </div>
        </div>
      ) : (
        <div className={`space-y-3 rounded-2xl p-4 text-white shadow ${express ? "bg-gradient-to-br from-wu-navy via-wu-blue to-emerald-800" : "bg-gradient-to-br from-wu-blue to-wu-navy"}`}>
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${express ? "bg-wu-green text-slate-950" : "bg-sky-300 text-slate-950"}`}>
                {express ? t(lang, "badgeExpress") : t(lang, "badgeRewards")}
              </span>
              <div className="mt-1.5 text-2xl font-black" data-testid="points-balance">
                {customer.points.toLocaleString(locale)} <span className="text-sm font-bold text-sky-200">{t(lang, "pts")}</span>
              </div>
              <div className="text-xs text-sky-100">
                {t(lang, "plateLine")}: {customer.plate || "—"} • {express ? `${t(lang, "statusWord")}: ${membershipLabel(lang, customer.membershipStatus)}` : t(lang, "payPerWash")}
              </div>
            </div>
            <div className="shrink-0 rounded-xl bg-white p-1.5 text-center text-slate-900">
              <QrMark />
              <div className="text-[10px] font-bold">{t(lang, "scan")}</div>
            </div>
          </div>
          <div className="flex items-center justify-between rounded-xl bg-white/10 px-3 py-2 text-xs">
            <span>{express ? t(lang, "memberVisits") : t(lang, "earnRate")}</span>
            <span className="font-bold text-wu-green">{express ? (customer.dailyVisitAwarded ? t(lang, "todayClaimed") : t(lang, "todayReady")) : t(lang, "oneX")}</span>
          </div>
        </div>
      )}

      {customer.slug === "guest-jordan" && customer.enrolled ? (
        <p className="rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-xs text-sky-950">{t(lang, "demoEnrolledNote")}</p>
      ) : null}

      {customer.freeWashCode ? (
        <div className="flex items-center justify-between gap-2 rounded-xl border-2 border-wu-green bg-emerald-50 p-3" data-testid="free-wash-code">
          <div>
            <div className="text-xs font-extrabold text-emerald-900">{t(lang, "freeWashReady")}</div>
            <div className="text-xs text-emerald-800">
              {t(lang, "scanKiosk")}: <strong>{customer.freeWashCode}</strong>
            </div>
          </div>
          <span className="rounded-lg bg-wu-green px-2.5 py-1 text-[11px] font-extrabold text-slate-950">{t(lang, "active")}</span>
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-2.5">
        <button type="button" className="rounded-xl border border-slate-200 bg-white p-3 text-left shadow-sm" onClick={() => onTab("services")}>
          <div className="text-lg">🧴</div>
          <div className="text-xs font-extrabold">{t(lang, "orderSupplies")}</div>
          <div className="text-xs text-slate-500">{t(lang, "orderSuppliesSub")}</div>
        </button>
        <button type="button" className="rounded-xl border border-slate-200 bg-white p-3 text-left shadow-sm" onClick={() => onTab("services")}>
          <div className="text-lg">✨</div>
          <div className="text-xs font-extrabold">{t(lang, "specialDetails")}</div>
          <div className="text-xs text-slate-500">{t(lang, "specialDetailsSub")}</div>
        </button>
        <button type="button" className="rounded-xl border border-slate-200 bg-white p-3 text-left shadow-sm" onClick={() => onTab("services")}>
          <div className="text-lg">🚨</div>
          <div className="text-xs font-extrabold">{t(lang, "bayAlert")}</div>
          <div className="text-xs text-slate-500">{t(lang, "bayAlertSub")}</div>
        </button>
        <button type="button" className="rounded-xl border border-slate-200 bg-white p-3 text-left shadow-sm" onClick={() => onTab("rewards")}>
          <div className="text-lg">🤝</div>
          <div className="text-xs font-extrabold">{t(lang, "referEarn")}</div>
          <div className="text-xs text-slate-500">{express ? t(lang, "referExpress") : t(lang, "referRewards")}</div>
        </button>
      </div>

      {!express ? (
        <div className="card space-y-2">
          <div className="text-xs font-extrabold text-wu-blue">{t(lang, "joinUnlimitedTitle")}</div>
          <p className="text-xs text-slate-600">{t(lang, "joinUnlimitedSub")}</p>
          <a href={PORTAL_URL} target="_blank" rel="noopener noreferrer" className="btn-green block w-full text-center text-xs">
            {t(lang, "joinPortalBtn")} ↗
          </a>
          <a href={PLANS_URL} target="_blank" rel="noopener noreferrer" className="block text-center text-[11px] font-semibold text-slate-500">
            washuptx.com/carwash
          </a>
        </div>
      ) : null}

    </div>
  );
}
