"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { DEMO_CUSTOMERS, LOCATION, type Lang } from "@/lib/constants";
import type { MessageKey } from "@/lib/i18n";
import { api } from "@/lib/api";
import { t } from "@/lib/i18n";
import { Wordmark } from "./Logo";

type BeforeInstallPromptEvent = Event & { prompt: () => Promise<void> };

export function DemoBar({
  lang,
  slug,
  onLang,
  onSlug,
}: {
  lang: Lang;
  slug: string;
  onLang: (lang: Lang) => void;
  onSlug: (slug: string) => void;
}) {
  const pathname = usePathname();
  const onStaff = pathname.startsWith("/staff");
  const [openCount, setOpenCount] = useState(0);
  const [install, setInstall] = useState<BeforeInstallPromptEvent | null>(null);
  const [resetting, setResetting] = useState(false);

  useEffect(() => {
    let stop = false;
    const load = async () => {
      try {
        const data = await api<{ openCount: number }>("/api/tickets");
        if (!stop) setOpenCount(data.openCount);
      } catch {
        /* The badge can wait for the next poll. */
      }
    };
    load();
    const timer = setInterval(load, 4000);
    return () => {
      stop = true;
      clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setInstall(event as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  async function resetDemo() {
    if (!window.confirm(t(lang, "resetConfirm"))) return;
    setResetting(true);
    try {
      await api("/api/demo/reset", { method: "POST" });
      window.location.reload();
    } catch {
      setResetting(false);
    }
  }

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-3 py-3 sm:px-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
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
            <div className="inline-flex overflow-hidden rounded-lg border border-slate-200 text-xs font-bold">
              <Link href="/" className={!onStaff ? "bg-wu-green px-3 py-1.5 text-slate-950" : "bg-white px-3 py-1.5 text-slate-700"} data-testid="nav-customer">
                {t(lang, "customerApp")}
              </Link>
              <Link href="/staff" className={onStaff ? "bg-wu-green px-3 py-1.5 text-slate-950" : "bg-white px-3 py-1.5 text-slate-700"} data-testid="nav-staff">
                {t(lang, "staffAlerts")} ({openCount})
              </Link>
            </div>
            {install ? (
              <button
                type="button"
                className="rounded-lg border border-wu-blue px-3 py-1.5 text-xs font-bold text-wu-blue"
                onClick={() => install.prompt().then(() => setInstall(null))}
              >
                {t(lang, "install")}
              </button>
            ) : null}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-slate-500">{t(lang, "demoCustomer")}</span>
          {DEMO_CUSTOMERS.map((persona) => {
            const labelKey: MessageKey = persona.slug === "guest-jordan" ? "personaNew" : persona.slug === "rewards-alex" ? "personaRewards" : "personaExpress";
            return (
            <button
              key={persona.slug}
              type="button"
              data-testid={`persona-${persona.slug}`}
              onClick={() => onSlug(persona.slug)}
              className={
                slug === persona.slug
                  ? "rounded-lg border border-wu-blue bg-wu-blue px-2.5 py-1.5 text-xs font-bold text-white"
                  : "rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700"
              }
            >
              {t(lang, labelKey)}
            </button>
            );
          })}
          <button type="button" className="shrink-0 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-600" onClick={resetDemo} disabled={resetting} data-testid="reset-demo">
            {resetting ? t(lang, "working") : t(lang, "resetDemo")}
          </button>
        </div>
      </div>
    </header>
  );
}
