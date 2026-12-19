"use client";

import { useState } from "react";
import { PLANS, PLANS_URL, formatPhone, planPriceLabel, type Lang } from "@/lib/constants";
import { planName } from "@/lib/copy";
import { api, RequestError } from "@/lib/api";
import { membershipLabel, t, tierLabel } from "@/lib/i18n";
import type { CustomerDTO } from "@/lib/types";
import { PortalLink } from "./PortalLink";

export function AccountPanel({
  customer,
  lang,
  onCancel,
  onSaved,
}: {
  customer: CustomerDTO;
  lang: Lang;
  onCancel: () => void;
  onSaved: (customer: CustomerDTO) => void;
}) {
  const [firstName, setFirstName] = useState(customer.firstName);
  const [lastName, setLastName] = useState(customer.lastName);
  const [phone, setPhone] = useState(formatPhone(customer.phone));
  const [email, setEmail] = useState(customer.email);
  const [plate, setPlate] = useState(customer.plate);
  const [smsConsent, setSmsConsent] = useState(customer.smsConsent);
  const [saving, setSaving] = useState(false);
  const [profileError, setProfileError] = useState("");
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
              <strong>{formatPhone(customer.phone) || customer.phone}</strong>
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
        <PortalLink lang={lang} />
        {express && customer.membershipStatus !== "CANCELLED" ? (
          <button type="button" className="w-full rounded-xl border border-rose-300 py-2.5 text-xs font-bold text-rose-700 hover:bg-rose-50" onClick={onCancel} data-testid="cancel-membership">
            {t(lang, "cancelMembership")} ({t(lang, "cancelHint")})
          </button>
        ) : null}
      </div>

      <form
        className="card space-y-2"
        onSubmit={(event) => {
          event.preventDefault();
          setSaving(true);
          setProfileError("");
          void api<{ customer: CustomerDTO }>("/api/me", {
            method: "PATCH",
            body: JSON.stringify({ firstName, lastName, phone, email, plate, smsConsent }),
          })
            .then((data) => onSaved(data.customer))
            .catch((reason: unknown) => {
              const code = reason instanceof RequestError ? reason.code : "";
              setProfileError(code === "NEED_NAME" || code === "NEED_CONTACT" ? (lang === "es" ? "Revisa nombre, apellido y teléfono." : "Check first name, last name, and phone.") : t(lang, "errGeneric"));
            })
            .finally(() => setSaving(false));
        }}
      >
        <div className="text-xs font-extrabold text-wu-navy">{lang === "es" ? "Tu perfil" : "Your profile"}</div>
        <div className="grid grid-cols-2 gap-2">
          <input className="field" value={firstName} onChange={(event) => setFirstName(event.target.value)} placeholder={lang === "es" ? "Nombre" : "First name"} data-testid="profile-first-name" />
          <input className="field" value={lastName} onChange={(event) => setLastName(event.target.value)} placeholder={lang === "es" ? "Apellido" : "Last name"} data-testid="profile-last-name" />
        </div>
        <input className="field" inputMode="tel" value={phone} onChange={(event) => setPhone(formatPhone(event.target.value))} placeholder="(000) 000-0000" data-testid="profile-phone" />
        <input className="field" inputMode="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="email@gmail.com" data-testid="profile-email" />
        <input className="field uppercase" maxLength={20} value={plate} onChange={(event) => setPlate(event.target.value.slice(0, 20))} placeholder={lang === "es" ? "Código de barras o placa" : "Barcode or license plate"} data-testid="profile-plate" />
        <label className="flex items-start gap-2 text-[11px] leading-snug text-slate-600">
          <input className="mt-0.5" type="checkbox" checked={smsConsent} onChange={(event) => setSmsConsent(event.target.checked)} data-testid="profile-sms" />
          <span>
            {lang === "es"
              ? "Acepto recibir mensajes transaccionales de WashUp Express Car Wash al teléfono de arriba. Pueden aplicar tarifas de datos. Responde STOP para cancelar."
              : "I agree to receive transactional messages from WashUp Express Car Wash, at the phone number above. Data rates may apply, reply STOP to opt-out."}
          </span>
        </label>
        {profileError ? <p className="text-xs font-semibold text-rose-700">{profileError}</p> : null}
        <button type="submit" className="btn-blue w-full text-xs" disabled={saving} data-testid="profile-save">
          {saving ? t(lang, "working") : lang === "es" ? "Guardar perfil" : "Save profile"}
        </button>
      </form>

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
