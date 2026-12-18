"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LOCATION, type Lang } from "@/lib/constants";
import { t } from "@/lib/i18n";
import { Wordmark } from "./Logo";

export function SiteHeader({ lang, onLang }: { lang: Lang; onLang: (lang: Lang) => void }) {
  const pathname = usePathname();
  const onStaff = pathname.startsWith("/staff");
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-3 py-3 sm:px-5">
        <div className="flex min-w-0 items-center gap-3">
          <Wordmark />
          <div className="min-w-0">
            <div className="truncate text-base font-extrabold tracking-tight text-slate-950">
              WashUp <span className="text-wu-green">Express</span>
            </div>
            <p className="truncate text-xs text-slate-500">{LOCATION}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex overflow-hidden rounded-lg border border-slate-200 text-xs font-bold" role="group" aria-label={t(lang, "langName")}>
            <button type="button" className={lang === "en" ? "bg-wu-blue px-3 py-1.5 text-white" : "bg-white px-3 py-1.5 text-slate-700"} onClick={() => onLang("en")}>
              EN
            </button>
            <button type="button" className={lang === "es" ? "bg-wu-blue px-3 py-1.5 text-white" : "bg-white px-3 py-1.5 text-slate-700"} onClick={() => onLang("es")}>
              ES
            </button>
          </div>
          <Link href={onStaff ? "/" : "/staff"} className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700">
            {onStaff ? t(lang, "customerApp") : t(lang, "staffAlerts").replace(/\s*\(.*\)/, "")}
          </Link>
        </div>
      </div>
    </header>
  );
}
