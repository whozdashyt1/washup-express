"use client";

import { REWARDS, type Lang } from "@/lib/constants";
import { formatLedger, formatVoucherTitle, rewardName, timeAgo } from "@/lib/copy";
import { t } from "@/lib/i18n";
import type { CustomerDTO } from "@/lib/types";

function pointsText(points: number): string {
  if (points > 0) return `+${points}`;
  if (points === 0) return "+0";
  return String(points);
}

export function RewardsPanel({
  customer,
  lang,
  busy,
  onRedeem,
}: {
  customer: CustomerDTO;
  lang: Lang;
  busy: boolean;
  onRedeem: (rewardId: string) => void;
}) {
  const locale = lang === "es" ? "es-MX" : "en-US";
  const mult = customer.tier === "EXPRESS" ? "2x" : "1x";
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between rounded-2xl bg-wu-navy p-3.5 text-white">
        <div>
          <div className="text-xs text-sky-200">
            {t(lang, "availablePoints")} ({mult})
          </div>
          <div className="text-2xl font-black text-wu-green" data-testid="rewards-points">
            {customer.points.toLocaleString(locale)} {t(lang, "pts")}
          </div>
        </div>
        {customer.referralCode ? (
          <div className="text-right text-xs">
            <div className="text-sky-200">{t(lang, "referralCode")}</div>
            <div className="mt-0.5 rounded-lg bg-white/15 px-2 py-1 font-mono font-bold">{customer.referralCode}</div>
          </div>
        ) : null}
      </div>

      {!customer.enrolled ? <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-950">{t(lang, "enrollToRedeem")}</p> : null}

      <div className="card space-y-2">
        <div className="text-xs font-extrabold text-wu-navy">{t(lang, "redeemTitle")}</div>
        {REWARDS.map((reward) => {
          const affordable = customer.enrolled && customer.points >= reward.cost;
          return (
            <div key={reward.id} className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 p-2.5 text-xs">
              <div>
                <div className="font-bold">{rewardName(reward.id, lang)}</div>
                <div className="text-slate-500">
                  {reward.cost} {t(lang, "pts")}
                </div>
              </div>
              <button type="button" disabled={busy || !affordable} onClick={() => onRedeem(reward.id)} className={affordable ? "rounded-lg bg-wu-blue px-3 py-1.5 font-extrabold text-white" : "rounded-lg bg-slate-200 px-3 py-1.5 font-extrabold text-slate-500"} data-testid={`redeem-${reward.id}`}>
                {t(lang, "redeem")}
              </button>
            </div>
          );
        })}
      </div>

      {customer.vouchers.length > 0 ? (
        <div className="card space-y-2">
          <div className="text-xs font-extrabold text-emerald-800">{t(lang, "myVouchers")}</div>
          {customer.vouchers.map((voucher) => (
            <div key={voucher.id} className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-2.5 text-xs">
              <span className="font-bold text-emerald-950">{formatVoucherTitle(lang, voucher.titleKey)}</span>
              <code className="rounded border border-emerald-300 bg-white px-2 py-0.5 font-bold">{voucher.code}</code>
            </div>
          ))}
        </div>
      ) : null}

      <div className="card space-y-2">
        <div className="text-xs font-extrabold text-wu-navy">{t(lang, "ledgerTitle")}</div>
        {customer.ledger.length === 0 ? <p className="text-xs text-slate-500">{t(lang, "noActivity")}</p> : null}
        {customer.ledger.slice(0, 6).map((entry) => (
          <div key={entry.id} className="flex items-center justify-between gap-2 border-b border-slate-100 py-1 text-xs last:border-0">
            <div className="min-w-0 pr-2">
              <div className="truncate font-semibold">{formatLedger(lang, entry.labelKey, entry.labelParams)}</div>
              <div className="text-slate-400">{timeAgo(entry.createdAt, lang)}</div>
            </div>
            <span className={entry.points < 0 ? "shrink-0 font-extrabold text-rose-600" : entry.points === 0 ? "shrink-0 font-extrabold text-slate-400" : "shrink-0 font-extrabold text-emerald-700"}>
              {pointsText(entry.points)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
