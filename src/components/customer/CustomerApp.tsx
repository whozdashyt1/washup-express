"use client";

import { useEffect, useRef, useState } from "react";
import { type AlertId, type SaveReason, type Scent, type SupplyId } from "@/lib/constants";
import { isExpressMember, quoteDetailOrder, type DetailAddonId, type DetailBundleId } from "@/lib/detailMenu";
import { api, RequestError } from "@/lib/api";
import { formatLocation, serviceName } from "@/lib/copy";
import { errorText, headerCap, headerTier, t } from "@/lib/i18n";
import type { OfferSpec } from "@/lib/retention";
import type { BayDTO, CustomerDTO, NoticeDTO } from "@/lib/types";
import { SiteHeader } from "../SiteHeader";
import { AuthPanel } from "./AuthPanel";
import { WashMark } from "../Logo";
import { usePrefs } from "../usePrefs";
import { AccountPanel } from "./AccountPanel";
import { CheckoutModal, CancelModal } from "./FlowModals";
import { BayCard } from "./BayCard";
import { HomePanel } from "./HomePanel";
import { RewardsPanel } from "./RewardsPanel";
import { ServicesPanel } from "./ServicesPanel";

type DetailCheckout = { bundleId: DetailBundleId | null; addonIds: DetailAddonId[] };

type Tab = "home" | "services" | "rewards" | "account";

type CancelState = {
  step: "reason" | "offer" | "final";
  sessionId?: string;
  offers: OfferSpec[];
  offerIndex: number;
};

export function CustomerApp() {
  const { lang, setLang, theme, setTheme, ready } = usePrefs();
  const [tab, setTab] = useState<Tab>("home");
  const [customer, setCustomer] = useState<CustomerDTO | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [parked, setParked] = useState(true);
  const [bay, setBay] = useState(7);
  const [make, setMake] = useState("");
  const [color, setColor] = useState("");
  const [scent, setScent] = useState<Scent>("Cherry Scent");
  const [checkout, setCheckout] = useState<DetailCheckout | null>(null);
  const [cancel, setCancel] = useState<CancelState | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [baySession, setBaySession] = useState<BayDTO | null>(null);
  const [notices, setNotices] = useState<NoticeDTO[]>([]);
  const epoch = useRef(0);
  const syncedSlug = useRef<string | null>(null);

  useEffect(() => {
    if (!ready) return;
    let stop = false;
    const load = () => {
      const ticket = epoch.current;
      api<{ customer: CustomerDTO | null; bay?: BayDTO | null; notices?: NoticeDTO[] }>("/api/me")
        .then((data) => {
          if (!stop && ticket === epoch.current) {
            setCustomer(data.customer);
            setBaySession(data.bay ?? null);
            setNotices(data.notices ?? []);
            if (data.bay?.bay) setBay(data.bay.bay);
            setLoaded(true);
            setError("");
          }
        })
        .catch((reason: unknown) => {
          if (stop || ticket !== epoch.current) return;
          const code = reason instanceof RequestError ? reason.code : "REQUEST_FAILED";
          setLoaded(true);
          setError(errorText(lang, code));
        });
    };
    load();
    const timer = setInterval(load, 3000);
    return () => {
      stop = true;
      clearInterval(timer);
    };
  }, [ready, lang]);

  useEffect(() => {
    if (!customer || syncedSlug.current === customer.slug) return;
    syncedSlug.current = customer.slug;
    setParked(customer.isParked);
    setBay(baySession?.bay ?? customer.selectedBay);
    setMake(customer.vehicleMake);
    setColor(customer.vehicleColor);
    setScent((customer.fragranceScent === "New Car Scent" ? "New Car Scent" : "Cherry Scent") as Scent);
    setTab("home");
    setCancel(null);
    setCheckout(null);
  }, [customer]);

  async function mutate<T extends { customer: CustomerDTO }>(work: () => Promise<T>): Promise<T | null> {
    epoch.current += 1;
    setBusy(true);
    setError("");
    try {
      const result = await work();
      setCustomer(result.customer);
      return result;
    } catch (reason) {
      const code = reason instanceof RequestError ? reason.code : "REQUEST_FAILED";
      const missing = reason instanceof RequestError ? reason.missing : undefined;
      setError(errorText(lang, code, { missing }));
      return null;
    } finally {
      epoch.current += 1;
      setBusy(false);
    }
  }

  function profile() {
    return {
      isParked: parked,
      selectedBay: bay,
      vehicleMake: make,
      vehicleColor: color,
      fragranceScent: scent,
    };
  }

  async function enroll(phone: string, plate: string) {
    await mutate(() =>
      api<{ customer: CustomerDTO }>(`/api/me/enroll`, {
        method: "POST",
        body: JSON.stringify({ phone, plate }),
      }),
    );
  }

  async function order(body: Record<string, unknown>) {
    await mutate(() =>
      api<{ customer: CustomerDTO }>(`/api/me/orders`, {
        method: "POST",
        body: JSON.stringify({ ...profile(), ...body }),
      }),
    );
  }

  function openDetail(selection: DetailCheckout) {
    if (!parked && (!make.trim() || !color.trim())) {
      setError(t(lang, "errNeedVehicle"));
      return;
    }
    if (!selection.bundleId && selection.addonIds.length === 0) return;
    setCheckout(selection);
  }

  async function payDetail() {
    if (!checkout) return;
    await order({
      type: "detail",
      bundleId: checkout.bundleId ?? undefined,
      addonIds: checkout.addonIds,
    });
    setCheckout(null);
  }

  async function redeem(rewardId: string) {
    await mutate(() =>
      api<{ customer: CustomerDTO }>(`/api/me/redemptions`, {
        method: "POST",
        body: JSON.stringify({ rewardId }),
      }),
    );
  }

  async function startCancel(reason: SaveReason) {
    const result = await mutate(() =>
      api<{ customer: CustomerDTO; sessionId: string; offers: OfferSpec[]; step: "offer" }>(`/api/me/retention`, {
        method: "POST",
        body: JSON.stringify({ action: "start", reason }),
      }),
    );
    if (result) {
      setCancel({ step: "offer", sessionId: result.sessionId, offers: result.offers, offerIndex: 0 });
    }
  }

  async function declineOffer() {
    if (!cancel?.sessionId) return;
    const result = await mutate(() =>
      api<{ customer: CustomerDTO; step: "offer" | "final"; offerIndex: number; offers: OfferSpec[]; sessionId: string }>(
        `/api/me/retention`,
        { method: "POST", body: JSON.stringify({ action: "decline", sessionId: cancel.sessionId }) },
      ),
    );
    if (result) {
      setCancel({ step: result.step === "final" ? "final" : "offer", sessionId: result.sessionId, offers: result.offers, offerIndex: result.offerIndex });
    }
  }

  async function acceptOffer(newPlate?: string) {
    if (!cancel?.sessionId) return;
    await mutate(() =>
      api<{ customer: CustomerDTO }>(`/api/me/retention`, {
        method: "POST",
        body: JSON.stringify({ action: "accept", sessionId: cancel.sessionId, newPlate: newPlate || undefined }),
      }),
    );
    setCancel(null);
  }

  async function confirmCancel() {
    if (!cancel?.sessionId) return;
    await mutate(() =>
      api<{ customer: CustomerDTO }>(`/api/me/retention`, {
        method: "POST",
        body: JSON.stringify({ action: "confirm-cancel", sessionId: cancel.sessionId }),
      }),
    );
    setCancel(null);
  }

  const locale = lang === "es" ? "es-MX" : "en-US";
  const expressMember = customer ? isExpressMember(customer.tier, customer.membershipStatus) : false;
  const detailQuote = checkout
    ? quoteDetailOrder({ bundleId: checkout.bundleId, addonIds: checkout.addonIds, expressMember })
    : null;
  const locationLabel = formatLocation(lang, parked ? "bay" : "tunnel", parked ? { bay: String(bay) } : { color, make });

  return (
    <div className="min-h-dvh" data-testid="customer-app">
      <SiteHeader lang={lang} onLang={setLang} theme={theme} onTheme={setTheme} />
      <main className="mx-auto w-full max-w-[460px] md:px-3 md:py-6">
        <section className="flex flex-col bg-slate-50 md:h-[min(740px,calc(100dvh-8.5rem))] md:overflow-hidden md:rounded-[36px] md:border-[8px] md:border-slate-900 md:shadow-phone">
          <header className="flex items-center justify-between bg-wu-navy px-4 pb-3 pt-3 text-white md:rounded-t-[24px]">
            <div className="flex min-w-0 items-center gap-2">
              <WashMark />
              <div className="min-w-0">
                <div className="truncate text-xs text-sky-200" data-testid="header-tier">
                  {customer ? headerTier(lang, customer.tier, customer.enrolled) : t(lang, "loading")}
                </div>
              </div>
            </div>
            <div className="shrink-0 text-right">
              <div className="text-sm font-extrabold text-wu-green" data-testid="header-points">
                {customer ? customer.points.toLocaleString(locale) : "—"} {t(lang, "pts")}
              </div>
              <div className="text-xs text-sky-200" data-testid="header-cap">
                {customer ? headerCap(lang, customer.tier, customer.enrolled, customer.dailyVisitAwarded) : ""}
              </div>
              {customer ? (
                <button
                  type="button"
                  className="mt-1 text-[11px] font-bold text-sky-200 underline"
                  onClick={() => {
                    void api("/api/auth/signout", { method: "POST" }).then(() => {
                      setCustomer(null);
                      setTab("home");
                    });
                  }}
                >
                  {lang === "es" ? "Salir" : "Sign out"}
                </button>
              ) : null}
            </div>
          </header>

          <div className="flex-1 space-y-3 p-3.5 md:overflow-y-auto phone-scroll">
            {error ? (
              <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800" role="alert" data-testid="app-error">
                {error}
              </p>
            ) : null}
            {!loaded ? (
              <p className="py-16 text-center text-sm font-semibold text-slate-500">{t(lang, "loading")}</p>
            ) : !customer ? (
              <AuthPanel
                lang={lang}
                busy={busy}
                onSignedIn={(session) => {
                  setCustomer(session.customer);
                  setBaySession(session.bay);
                  setNotices(session.notices);
                  setBay(session.bay?.bay ?? session.customer.selectedBay);
                  setError("");
                }}
              />
            ) : (
              <>
                <BayCard
                  lang={lang}
                  bayNumber={bay}
                  bay={baySession}
                  notices={notices}
                  busy={busy}
                  onCheckIn={() => {
                    setBusy(true);
                    void api<{ bay: BayDTO | null; notices: NoticeDTO[] }>("/api/me/bay", { method: "POST", body: JSON.stringify({ action: "check-in", bay }) })
                      .then((data) => {
                        setBaySession(data.bay);
                        setNotices(data.notices);
                      })
                      .catch((reason: unknown) => setError(errorText(lang, reason instanceof RequestError ? reason.code : "REQUEST_FAILED")))
                      .finally(() => setBusy(false));
                  }}
                  onLeave={() => {
                    setBusy(true);
                    void api<{ bay: BayDTO | null; notices: NoticeDTO[] }>("/api/me/bay", { method: "POST", body: JSON.stringify({ action: "leave" }) })
                      .then((data) => {
                        setBaySession(data.bay);
                        setNotices(data.notices);
                      })
                      .catch((reason: unknown) => setError(errorText(lang, reason instanceof RequestError ? reason.code : "REQUEST_FAILED")))
                      .finally(() => setBusy(false));
                  }}
                  onTip={(cents) => {
                    setBusy(true);
                    void api<{ bay: BayDTO | null }>("/api/me/bay/tip", { method: "POST", body: JSON.stringify({ amountCents: cents }) })
                      .then((data) => setBaySession(data.bay))
                      .catch((reason: unknown) => setError(errorText(lang, reason instanceof RequestError ? reason.code : "REQUEST_FAILED")))
                      .finally(() => setBusy(false));
                  }}
                  onDismiss={(id) => {
                    void api<{ notices: NoticeDTO[] }>("/api/me/notices", { method: "POST", body: JSON.stringify({ id }) }).then((data) => setNotices(data.notices));
                  }}
                />
                {tab === "home" ? <HomePanel customer={customer} lang={lang} busy={busy} onEnroll={enroll} onTab={setTab} /> : null}
                {tab === "services" ? (
                  <ServicesPanel
                    customer={customer}
                    lang={lang}
                    parked={parked}
                    bay={bay}
                    make={make}
                    color={color}
                    scent={scent}
                    busy={busy}
                    onParked={setParked}
                    onBay={setBay}
                    onMake={setMake}
                    onColor={setColor}
                    onScent={setScent}
                    onSupply={(id: SupplyId) => order({ type: "supply", supplyId: id })}
                    onAlert={(id: AlertId) => order({ type: "alert", issue: id })}
                    onDetailCheckout={openDetail}
                  />
                ) : null}
                {tab === "rewards" ? <RewardsPanel customer={customer} lang={lang} busy={busy} onRedeem={redeem} /> : null}
                {tab === "account" ? <AccountPanel customer={customer} lang={lang} onCancel={() => setCancel({ step: "reason", offers: [], offerIndex: 0 })} onSaved={setCustomer} /> : null}
              </>
            )}
          </div>

          <nav className="sticky bottom-0 grid grid-cols-4 border-t border-slate-200 bg-white px-1 py-2 text-center md:static md:rounded-b-[24px]" style={{ paddingBottom: "max(0.5rem, env(safe-area-inset-bottom))" }}>
            {(
              [
                ["home", "🏠", "navHome"],
                ["services", "🧽", "navServices"],
                ["rewards", "🎁", "navRewards"],
                ["account", "💳", "navAccount"],
              ] as const
            ).map(([id, icon, key]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                data-testid={`tab-${id}`}
                className={tab === id ? "flex flex-col items-center gap-0.5 rounded-xl bg-sky-50 py-1 text-xs font-extrabold text-wu-blue" : "flex flex-col items-center gap-0.5 rounded-xl py-1 text-xs font-semibold text-slate-500"}
              >
                <span aria-hidden>{icon}</span>
                <span>{t(lang, key)}</span>
              </button>
            ))}
          </nav>
        </section>
      </main>

      {checkout && detailQuote && customer ? (
        <CheckoutModal
          customer={customer}
          lang={lang}
          lines={detailQuote.lines.map((line) => ({
            id: line.id,
            label: serviceName(line.id, lang),
            charged: line.charged,
            listPrice: line.listPrice,
            memberDiscounted: line.memberDiscounted,
          }))}
          total={detailQuote.total}
          memberSavings={detailQuote.memberSavings}
          pointsEstimate={detailQuote.pointsEstimate}
          parked={parked}
          location={locationLabel}
          busy={busy}
          onClose={() => setCheckout(null)}
          onPay={payDetail}
        />
      ) : null}
      {cancel && customer ? (
        <CancelModal
          customer={customer}
          lang={lang}
          step={cancel.step}
          offers={cancel.offers}
          offerIndex={cancel.offerIndex}
          busy={busy}
          onClose={() => setCancel(null)}
          onStart={startCancel}
          onAccept={acceptOffer}
          onDecline={declineOffer}
          onConfirm={confirmCancel}
        />
      ) : null}
    </div>
  );
}
