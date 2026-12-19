"use client";

import { useState } from "react";
import { PLANS, formatPhone, planPriceLabel, type Lang } from "@/lib/constants";
import { planName } from "@/lib/copy";
import { api } from "@/lib/api";
import { t } from "@/lib/i18n";
import type { BayDTO, CustomerDTO, NoticeDTO } from "@/lib/types";
import { PortalLink } from "./PortalLink";

export function AuthPanel({
  lang,
  onSignedIn,
}: {
  lang: Lang;
  busy?: boolean;
  onSignedIn: (session: { customer: CustomerDTO; bay: BayDTO | null; notices: NoticeDTO[] }) => void;
}) {
  const [mode, setMode] = useState<"signup" | "signin">("signup");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [plate, setPlate] = useState("");
  const [planId, setPlanId] = useState("rewards");
  const [password, setPassword] = useState("");
  const [smsConsent, setSmsConsent] = useState(false);
  const [contact, setContact] = useState("");
  const [error, setError] = useState("");
  const [working, setWorking] = useState(false);
  const es = lang === "es";

  async function submit() {
    setWorking(true);
    setError("");
    try {
      const path = mode === "signup" ? "/api/auth/signup" : "/api/auth/signin";
      const body =
        mode === "signup"
          ? { firstName, lastName, phone, email, plate, planId, password, smsConsent }
          : { contact, password };
      const data = await api<{ customer: CustomerDTO; bay?: BayDTO | null; notices?: NoticeDTO[] }>(path, { method: "POST", body: JSON.stringify(body) });
      onSignedIn({ customer: data.customer, bay: data.bay ?? null, notices: data.notices ?? [] });
    } catch (reason) {
      const code = reason instanceof Error ? reason.message : "";
      if (code === "ALREADY_ENROLLED") setError(es ? "Ese teléfono o correo ya tiene una cuenta. Entra en su lugar." : "That phone or email already has an account. Sign in instead.");
      else if (code === "AUTH_FAILED") setError(es ? "Ese teléfono, correo o contraseña no coincide." : "That phone, email, or password does not match.");
      else if (code === "TOO_MANY_ATTEMPTS") setError(es ? "Demasiados intentos. Espera unos minutos." : "Too many attempts. Wait a few minutes and try again.");
      else if (code === "NEED_PASSWORD") setError(es ? "Usa una contraseña de al menos 8 caracteres." : "Use a password of at least 8 characters.");
      else if (code === "NEED_SMS_CONSENT") setError(es ? "Acepta los mensajes de texto para crear la cuenta." : "Agree to transactional text messages to create the account.");
      else if (code === "NEED_CONTACT" || code === "NEED_NAME") setError(es ? "Escribe nombre, apellido y un teléfono de 10 dígitos." : "Enter first name, last name, and a 10-digit phone number.");
      else setError(t(lang, "errGeneric"));
    } finally {
      setWorking(false);
    }
  }

  return (
    <div className="space-y-3" data-testid="auth-panel">
      <div className="rounded-2xl bg-gradient-to-br from-wu-blue to-wu-navy p-4 text-white">
        <h2 className="text-base font-extrabold">{es ? "Tu cuenta WashUp" : "Your WashUp account"}</h2>
        <p className="mt-1 text-xs text-sky-100">
          {es
            ? "Regístrate con tu nombre, teléfono y una contraseña. También puedes entrar con teléfono o correo."
            : "Sign up with your name, phone, and a password. Sign in with your phone or email."}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" className={mode === "signup" ? "rounded-xl bg-wu-blue py-2 text-xs font-bold text-white" : "rounded-xl border border-slate-200 bg-white py-2 text-xs font-bold"} onClick={() => setMode("signup")}>
          {es ? "Crear cuenta" : "Sign up"}
        </button>
        <button type="button" className={mode === "signin" ? "rounded-xl bg-wu-blue py-2 text-xs font-bold text-white" : "rounded-xl border border-slate-200 bg-white py-2 text-xs font-bold"} onClick={() => setMode("signin")} data-testid="show-signin">
          {es ? "Entrar" : "Sign in"}
        </button>
      </div>
      {error ? <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800">{error}</p> : null}
      {mode === "signup" ? (
        <form
          className="card space-y-2"
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
        >
          <div className="grid grid-cols-2 gap-2">
            <input className="field" placeholder={es ? "Nombre" : "First name"} value={firstName} onChange={(event) => setFirstName(event.target.value)} data-testid="signup-first-name" required />
            <input className="field" placeholder={es ? "Apellido" : "Last name"} value={lastName} onChange={(event) => setLastName(event.target.value)} data-testid="signup-last-name" required />
          </div>
          <input className="field" inputMode="tel" placeholder="(000) 000-0000" value={phone} onChange={(event) => setPhone(formatPhone(event.target.value))} data-testid="signup-phone" required />
          <input className="field" inputMode="email" placeholder="email@gmail.com" value={email} onChange={(event) => setEmail(event.target.value)} data-testid="signup-email" />
          <input className="field uppercase" maxLength={20} placeholder={es ? "Código de barras o placa (opcional)" : "Barcode or license plate (optional)"} value={plate} onChange={(event) => setPlate(event.target.value.slice(0, 20))} data-testid="signup-plate" />
          <input className="field" type="password" autoComplete="new-password" placeholder={es ? "Contraseña (8+ caracteres)" : "Password (8+ characters)"} value={password} onChange={(event) => setPassword(event.target.value)} data-testid="signup-password" required />
          <label className="block text-xs font-bold text-slate-600">
            {es ? "Plan" : "Plan"}
            <select className="field mt-1" value={planId} onChange={(event) => setPlanId(event.target.value)} data-testid="signup-plan">
              <option value="rewards">{es ? "WashUp Rewards (gratis, puntos 1x)" : "WashUp Rewards (free, 1x points)"}</option>
              {PLANS.map((plan) => (
                <option key={plan.id} value={plan.id}>
                  {planName(plan.id, lang)} · {planPriceLabel(plan.monthlyCents, plan.singleCents, lang)}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-start gap-2 text-[11px] leading-snug text-slate-600">
            <input className="mt-0.5" type="checkbox" checked={smsConsent} onChange={(event) => setSmsConsent(event.target.checked)} data-testid="signup-sms" required />
            <span>
              {es
                ? "Acepto recibir mensajes transaccionales de WashUp Express Car Wash al teléfono de arriba. Pueden aplicar tarifas de datos. Responde STOP para cancelar."
                : "I agree to receive transactional messages from WashUp Express Car Wash, at the phone number above. Data rates may apply, reply STOP to opt-out."}
            </span>
          </label>
          <button type="submit" className="btn-green w-full" disabled={working || !smsConsent} data-testid="signup-submit">
            {working ? t(lang, "working") : es ? "Crear mi cuenta" : "Create my account"}
          </button>
        </form>
      ) : (
        <form
          className="card space-y-2"
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
        >
          <input className="field" placeholder={es ? "Teléfono o correo" : "Phone or email"} value={contact} onChange={(event) => setContact(event.target.value)} data-testid="signin-contact" />
          <input className="field" type="password" autoComplete="current-password" placeholder={es ? "Contraseña" : "Password"} value={password} onChange={(event) => setPassword(event.target.value)} data-testid="signin-password" />
          <button type="submit" className="btn-blue w-full" disabled={working} data-testid="signin-submit">
            {working ? t(lang, "working") : es ? "Entrar" : "Sign in"}
          </button>
        </form>
      )}
      <PortalLink lang={lang} />
    </div>
  );
}
