import {
  discountPriceLabel,
  type Lang,
  type OfferKind,
  type SaveReason,
  type SaveTierKey,
} from "./constants";

export type OfferSpec = {
  id: string;
  kind: OfferKind;
  tierKey?: SaveTierKey;
  pct?: number;
  price?: string;
};

export type PresentedOffer = OfferSpec & {
  badge: string;
  title: string;
  desc: string;
  actionText: string;
};

const FALLBACKS: Record<
  SaveTierKey,
  { title: Record<Lang, string>; desc: Record<Lang, string> }
> = {
  "50": {
    title: {
      en: "Downgrade to Quick Splash ($19.99/mo)",
      es: "Baja a Quick Splash ($19.99/mes)",
    },
    desc: {
      en: "Already used your 1x/year 50% off offer — save $20/mo by dropping to Quick Splash Unlimited.",
      es: "Ya usaste tu oferta de 50% (1 vez al año). Ahorra $20/mes pasando a Quick Splash ilimitado.",
    },
  },
  "30": {
    title: {
      en: "Free Rims Cleaning Credit ($15 Value)",
      es: "Crédito de limpieza de rines gratis (valor $15)",
    },
    desc: {
      en: "Already used your 1x/year 30% off offer — stay active and get a complimentary Rims Cleaning detail.",
      es: "Ya usaste tu oferta de 30% (1 vez al año). Quédate activo y recibe un detallado de rines de cortesía.",
    },
  },
  "15": {
    title: {
      en: "Pause 1 Month Instead ($0/mo)",
      es: "Pausa 1 mes en su lugar ($0/mes)",
    },
    desc: {
      en: "Already used your 1x/year 15% off offer — take 1 free pause month before cancelling.",
      es: "Ya usaste tu oferta de 15% (1 vez al año). Toma 1 mes de pausa gratis antes de cancelar.",
    },
  },
};

export function offerPausesMembership(spec: OfferSpec): boolean {
  return spec.id === "pause" || spec.id === "alt_15";
}

export function offerConsumesAnnualTier(spec: OfferSpec): spec is OfferSpec & { tierKey: SaveTierKey } {
  return spec.kind === "discount" && (spec.tierKey === "50" || spec.tierKey === "30" || spec.tierKey === "15");
}

export function buildSaveOfferSpecs(input: {
  reason: SaveReason;
  planPriceCents: number;
  used: Record<SaveTierKey, boolean>;
}): OfferSpec[] {
  const seq: OfferSpec[] = [];
  if (input.reason === "unused" || input.reason === "moving") {
    seq.push({ id: "pause", kind: "pause" });
  }
  if (input.reason === "vehicle") {
    seq.push({ id: "transfer", kind: "transfer" });
  }
  if (input.reason === "quality") {
    seq.push({ id: "rewash", kind: "rewash" });
  }

  const tiers: Array<{ key: SaveTierKey; pct: number }> = [
    { key: "50", pct: 50 },
    { key: "30", pct: 30 },
    { key: "15", pct: 15 },
  ];

  for (const tier of tiers) {
    if (!input.used[tier.key]) {
      seq.push({
        id: `off_${tier.key}`,
        kind: "discount",
        tierKey: tier.key,
        pct: tier.pct,
        price: discountPriceLabel(input.planPriceCents, tier.pct),
      });
    } else {
      seq.push({
        id: `alt_${tier.key}`,
        kind: "fallback",
        tierKey: tier.key,
        pct: tier.pct,
      });
    }
  }

  return seq.slice(0, 3);
}

export function presentOffer(spec: OfferSpec, lang: Lang): PresentedOffer {
  if (spec.kind === "pause") {
    return {
      ...spec,
      badge: lang === "es" ? "Recomendado para ti" : "Recommended for You",
      title: lang === "es" ? "Pausa tu membresía (1–3 meses) — $0/mes" : "Pause Your Membership (1–3 Months) — $0/mo",
      desc:
        lang === "es"
          ? "Conserva tu tarifa mensual y el estatus Express Loyalty 2x congelados hasta que vuelvas a lavar."
          : "Keep your current monthly rate and Express Loyalty 2x status frozen until you're ready to wash again.",
      actionText: lang === "es" ? "Pausar por 2 meses ($0)" : "Pause for 2 Months ($0)",
    };
  }

  if (spec.kind === "transfer") {
    return {
      ...spec,
      badge: lang === "es" ? "Cambio instantáneo gratis" : "Free Instant Switch",
      title: lang === "es" ? "Transfiere el plan a tu vehículo nuevo" : "Transfer Plan to Your New Vehicle",
      desc:
        lang === "es"
          ? "Misma tarifa, placa nueva en WashAssist — sin cuota de reinscripción."
          : "Same rate, new plate in WashAssist — no re-enrollment fee.",
      actionText: lang === "es" ? "Conservar y transferir placa" : "Keep & Transfer Plate",
    };
  }

  if (spec.kind === "rewash") {
    return {
      ...spec,
      badge: lang === "es" ? "Garantía del gerente" : "Manager Guarantee",
      title: lang === "es" ? "Relavado gratis + seguimiento del gerente" : "Free Re-Wash + Manager Follow-Up",
      desc:
        lang === "es"
          ? "Avisamos al encargado ahora mismo y acreditamos un relavado Ultimate en tu cuenta."
          : "We'll notify the site lead right now and credit an Ultimate re-wash on your account.",
      actionText: lang === "es" ? "Reclamar relavado gratis y quedarme" : "Claim Free Re-Wash & Stay",
    };
  }

  if (spec.kind === "discount" && spec.pct && spec.price) {
    return {
      ...spec,
      badge: lang === "es" ? "Oferta de retención (1 vez al año)" : "Save Offer (1x/Year Eligible)",
      title:
        lang === "es"
          ? `Quédate con ${spec.pct}% de descuento el próximo mes ($${spec.price})`
          : `Stay for ${spec.pct}% Off Next Month ($${spec.price})`,
      desc:
        lang === "es"
          ? `Conserva tus puntos Express Loyalty 2x y lavados ilimitados por $${spec.price} el próximo ciclo (límite 1 por año).`
          : `Keep your Express Loyalty 2x points and unlimited washes for $${spec.price} next cycle (limit 1 per year).`,
      actionText: lang === "es" ? `Aceptar ${spec.pct}% de descuento y quedarme` : `Claim ${spec.pct}% Off & Stay`,
    };
  }

  const tier = spec.tierKey ?? "15";
  const fallback = FALLBACKS[tier];
  return {
    ...spec,
    badge:
      lang === "es"
        ? `${spec.pct ?? tier}% de descuento ya usado este año`
        : `${spec.pct ?? tier}% Off Already Used This Year`,
    title: fallback.title[lang],
    desc: fallback.desc[lang],
    actionText: lang === "es" ? "Aceptar oferta y quedarme" : "Accept Offer & Stay",
  };
}
