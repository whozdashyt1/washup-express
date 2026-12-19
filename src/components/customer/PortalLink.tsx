"use client";

import { PORTAL_URL, type Lang } from "@/lib/constants";

export function PortalLink({ lang }: { lang: Lang }) {
  const es = lang === "es";
  return (
    <div className="space-y-1">
      <a
        href={PORTAL_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="btn-blue block w-full text-center text-xs"
        data-testid="portal-link"
      >
        {es ? "Administrar membresía en el portal Micrologic" : "Manage Membership in Micrologic Portal"} ↗
      </a>
      <p className="text-[11px] leading-snug text-slate-500">
        {es
          ? "Abre el portal WashUp para facturación WashAssist, actualizar la tarjeta o entrar con un código de un solo uso."
          : "Open the WashUp Portal for WashAssist billing, credit card updates, or one-time-code portal login."}
      </p>
    </div>
  );
}
