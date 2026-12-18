"use client";

import { useState } from "react";
import { PLANS, planPriceLabel, type Lang } from "@/lib/constants";
import { planName } from "@/lib/copy";
import { api } from "@/lib/api";
import { t } from "@/lib/i18n";
import type { BayDTO, CustomerDTO, NoticeDTO } from "@/lib/types";

export function AuthPanel({
  lang,
  onSignedIn,
}: {
  lang: Lang;
  busy?: boolean;
  onSignedIn: (session: { customer: CustomerDTO; bay: BayDTO | null; notices: NoticeDTO[] }) => void;
}) {
  const [mode, setMode] = useState<"signup" | "signin">("signup");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [plate, setPlate] = useState("");
  const [planId, setPlanId] = useState("rewards");
  const [password, setPassword] = useState("");
  const [contact, setContact] = useState("");
  const [error, setError] = useState("");
  const [working, setWorking] = useState(false);
  const es = lang === "es";

  async function submit() {
    setWorking(true);
    setError("");
    try {
      const path = mode === "signup" ? "/api/auth/signup" : "/api/auth/signin";
      const body = mode === "signup" ? { name, phone, email, plate, planId, password } : { contact, password };
      const data = await api<{ customer: CustomerDTO; bay?: BayDTO | null; notices?: NoticeDTO[] }>(path, { method: "POST", body: JSON.stringify(body) });
      onSignedIn({ customer: data.customer, bay: data.bay ?? null, notices: data.notices ?? [] });
    } catch (reason) {
      const code = reason instanceof Error ? reason.message : "";
      if (code === "ALREADY_ENROLLED") setError(es ? "Ese teléfono o correo ya tiene una cuenta. Entra en su lugar." : "That phone or email already has an account. Sign in instead.");
      else if (code === "AUTH_FAILED") setError(es ? "Ese teléfono, correo o contraseña no coincide." : "That phone, email, or password does not match.");
      else if (code === "TOO_MANY_ATTEMPTS") setError(es ? "Demasiados intentos. Espera unos minutos." : "Too many attempts. Wait a few minutes and try again.");
      else if (code === "NEED_PASSWORD") setError(es ? "Usa una contraseña de al menos 8 caracteres." : "Use a password of at least 8 characters.");
      else if (code === "NEED_CONTACT" || code === "NEED_NAME") setError(es ? "Escribe tu nombre y un teléfono o correo." : "Enter your name and a phone number or email.");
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
            ? "Regístrate con tu teléfono o correo y una contraseña. Tu sesión se queda en este teléfono."
            : "Sign up with your phone or email and a password. Your session stays on this phone."}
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
        <div className="card space-y-2">
          <input className="field" placeholder={es ? "Nombre" : "Name"} value={name} onChange={(event) => setName(event.target.value)} data-testid="signup-name" />
          <input className="field" inputMode="tel" placeholder={es ? "Teléfono" : "Phone"} value={phone} onChange={(event) => setPhone(event.target.value)} data-testid="signup-phone" />
          <input className="field" inputMode="email" placeholder={es ? "Correo" : "Email"} value={email} onChange={(event) => setEmail(event.target.value)} data-testid="signup-email" />
          <input className="field uppercase" placeholder={es ? "Placa (opcional)" : "License plate (optional)"} value={plate} onChange={(event) => setPlate(event.target.value)} data-testid="signup-plate" />
          <input className="field" type="password" autoComplete="new-password" placeholder={es ? "Contraseña (8+ caracteres)" : "Password (8+ characters)"} value={password} onChange={(event) => setPassword(event.target.value)} data-testid="signup-password" />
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
          <button type="button" className="btn-green w-full" disabled={working} onClick={submit} data-testid="signup-submit">
            {working ? t(lang, "working") : es ? "Crear mi cuenta" : "Create my account"}
          </button>
        </div>
      ) : (
        <div className="card space-y-2">
          <input className="field" placeholder={es ? "Teléfono o correo" : "Phone or email"} value={contact} onChange={(event) => setContact(event.target.value)} data-testid="signin-contact" />
          <input className="field" type="password" autoComplete="current-password" placeholder={es ? "Contraseña" : "Password"} value={password} onChange={(event) => setPassword(event.target.value)} data-testid="signin-password" />
          <button type="button" className="btn-blue w-full" disabled={working} onClick={submit} data-testid="signin-submit">
            {working ? t(lang, "working") : es ? "Entrar" : "Sign in"}
          </button>
        </div>
      )}
    </div>
  );
}
