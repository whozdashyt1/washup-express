import type { Lang, SaveReason, TicketStatus } from "./constants";
import { presentOffer, type OfferSpec } from "./retention";

const SERVICE: Record<string, Record<Lang, string>> = {
  "hand-dry": { en: "Associate Hand Dry", es: "Secado a mano del asociado" },
  rims: { en: "Rims Cleaning", es: "Limpieza de rines" },
  carpet: { en: "Carpet Cleaning", es: "Limpieza de alfombra" },
  headlight: { en: "Headlight Restoration", es: "Restauración de faros" },
  "quick-vac": { en: "Quick Interior Vacuum", es: "Aspirado interior rápido" },
  "complete-vac": { en: "Complete Interior Vacuum", es: "Aspirado interior completo" },
  dashboard: { en: "Dashboard Refresh", es: "Refresco de tablero" },
  cupholder: { en: "Cupholder & Console Cleaning", es: "Limpieza de portavasos y consola" },
  "interior-windows": { en: "Interior Window Cleaning", es: "Limpieza de ventanas interiores" },
  "floor-mats": { en: "Floor Mat Cleaning", es: "Limpieza de tapetes" },
  "bug-removal": { en: "Bug Removal", es: "Remoción de insectos" },
  "wheel-tire": { en: "Wheel & Tire Hand Detail", es: "Detalle a mano de rines y llantas" },
  "door-panel": { en: "Door Panel Wipe-Down", es: "Limpieza de paneles de puerta" },
  "trunk-vac": { en: "Trunk Vacuum", es: "Aspirado de cajuela" },
  "quick-splash-refresh": { en: "Quick Splash Refresh", es: "Quick Splash Refresh" },
  "shine-go-touch": { en: "Shine & Go Touch", es: "Shine & Go Touch" },
  "deluxe-detail-boost": { en: "Deluxe Detail Boost", es: "Deluxe Detail Boost" },
  "ultimate-washup-refresh": { en: "Ultimate WashUp Refresh", es: "Ultimate WashUp Refresh" },
};

const SERVICE_DESC: Record<string, Record<Lang, string>> = {
  "hand-dry": {
    en: "Microfiber hand dry right after tunnel or at bay",
    es: "Secado con microfibra al salir del túnel o en la bahía",
  },
  rims: {
    en: "Deep brake-dust & wheel face detail",
    es: "Detalle profundo de polvo de frenos y cara del rin",
  },
  carpet: {
    en: "Spot treatment & deep mat extraction",
    es: "Tratamiento de manchas y extracción profunda de tapetes",
  },
  headlight: {
    en: "Clarity polish & UV sealant",
    es: "Pulido de claridad y sellador UV",
  },
  "quick-vac": {
    en: "Fast cabin vacuum — $7.99 launch with any wash",
    es: "Aspirado rápido de cabina — $7.99 de lanzamiento con cualquier lavado",
  },
  "complete-vac": {
    en: "Full cabin vacuum including seats and floors",
    es: "Aspirado completo de cabina, asientos y pisos",
  },
  dashboard: {
    en: "Wipe and refresh dash surfaces",
    es: "Limpieza y refresco del tablero",
  },
  cupholder: {
    en: "Cupholders, console, and high-touch spots",
    es: "Portavasos, consola y puntos de contacto",
  },
  "interior-windows": {
    en: "Interior glass streak-free clean",
    es: "Vidrios interiores sin rayas",
  },
  "floor-mats": {
    en: "Remove, clean, and return floor mats",
    es: "Retira, limpia y coloca los tapetes",
  },
  "bug-removal": {
    en: "Front bumper and grill bug cleanup",
    es: "Limpieza de insectos en defensa y parrilla",
  },
  "wheel-tire": {
    en: "Hand clean wheels and dress tires",
    es: "Limpieza a mano de rines y brillo de llantas",
  },
};

const SUPPLY: Record<string, Record<Lang, string>> = {
  apc: { en: "All Purpose Cleaner (32 oz)", es: "Limpiador multiusos (32 oz)" },
  window: { en: "Window Cleaner (32 oz)", es: "Limpiavidrios (32 oz)" },
};

const SUPPLY_SUB: Record<string, Record<Lang, string>> = {
  apc: { en: "32 oz on-premise bottle", es: "Botella de 32 oz en sitio" },
  window: { en: "Streak-free 32 oz", es: "32 oz sin rayas" },
};

const ALERT: Record<string, Record<Lang, string>> = {
  towels: { en: "More Towels Needed", es: "Se necesitan más toallas" },
  vacuum: { en: "Vacuum Is Clogged", es: "Aspiradora obstruida" },
  trash: { en: "Trash Is Full", es: "Basura llena" },
};

const ALERT_SHORT: Record<string, Record<Lang, string>> = {
  towels: { en: "Need Towels", es: "Faltan toallas" },
  vacuum: { en: "Vac Clogged", es: "Asp. obstruida" },
  trash: { en: "Trash Full", es: "Basura llena" },
};

const REWARD: Record<string, Record<Lang, string>> = {
  fragrance: { en: "Free Air Fragrance Use", es: "Uso gratis de aromatizante" },
  "hand-dry": { en: "Free Associate Hand Dry ($12)", es: "Secado a mano gratis ($12)" },
  rims: { en: "Free Rims Cleaning ($15)", es: "Limpieza de rines gratis ($15)" },
  ultimate: { en: "Free Ultimate Wash Pass ($25)", es: "Pase Ultimate gratis ($25)" },
};

const REASON: Record<SaveReason, Record<Lang, string>> = {
  price: { en: "Too expensive right now", es: "Está muy caro por ahora" },
  unused: { en: "Not washing enough / Traveling", es: "No lavo lo suficiente / de viaje" },
  moving: { en: "Moving out of area", es: "Me mudo fuera del área" },
  vehicle: { en: "Sold or changed vehicle", es: "Vendí o cambié de vehículo" },
  quality: { en: "Unhappy with wash quality", es: "Insatisfecho con la calidad" },
};

const SCENT: Record<string, Record<Lang, string>> = {
  "Cherry Scent": { en: "Cherry Scent", es: "Aroma cereza" },
  "New Car Scent": { en: "New Car Scent", es: "Aroma a auto nuevo" },
};

const PLAN: Record<string, Record<Lang, string>> = {
  ultimate: { en: "Ultimate WashUp", es: "Ultimate WashUp" },
  deluxe: { en: "Deluxe Detail", es: "Deluxe Detail" },
  shine: { en: "Shine & Go", es: "Shine & Go" },
  splash: { en: "Quick Splash", es: "Quick Splash" },
};

function pair(table: Record<string, Record<Lang, string>>, id: string, lang: Lang): string {
  return table[id]?.[lang] ?? table[id]?.en ?? id;
}

export function serviceName(id: string, lang: Lang): string {
  return pair(SERVICE, id, lang);
}

export function serviceDesc(id: string, lang: Lang): string {
  return pair(SERVICE_DESC, id, lang);
}

export function supplyName(id: string, lang: Lang, scent?: string): string {
  if (id === "fragrance") {
    const label = lang === "es" ? "Aromatizante para auto" : "Car Air Fragrance";
    const scentLabel = scent ? pair(SCENT, scent, lang) : "";
    return scentLabel ? `${label} — ${scentLabel}` : label;
  }
  return pair(SUPPLY, id, lang);
}

export function supplySubtitle(id: string, lang: Lang): string {
  if (id === "fragrance") return lang === "es" ? "Elige el aroma y lo llevamos a tu auto" : "Pick a scent and we'll bring it to your car";
  return pair(SUPPLY_SUB, id, lang);
}

export function alertName(id: string, lang: Lang): string {
  return pair(ALERT, id, lang);
}

export function alertShort(id: string, lang: Lang): string {
  return pair(ALERT_SHORT, id, lang);
}

export function rewardName(id: string, lang: Lang): string {
  return pair(REWARD, id, lang);
}

export function reasonLabel(reason: string, lang: Lang): string {
  if (reason in REASON) return REASON[reason as SaveReason][lang];
  return reason;
}

export function scentLabel(scent: string, lang: Lang): string {
  return pair(SCENT, scent, lang);
}

export function planName(id: string, lang: Lang): string {
  return pair(PLAN, id, lang);
}

export function formatLedger(lang: Lang, key: string, params: Record<string, string>): string {
  const service = params.service ? serviceName(params.service, lang) : "";
  const reward = params.reward ? rewardName(params.reward, lang) : "";
  switch (key) {
    case "ledger.renewalBonus":
      return lang === "es" ? "Bono de renovación mensual (Express 2x)" : "Monthly Renewal Bonus (Express 2x)";
    case "ledger.renewalBilling":
      return lang === "es" ? "Renovación de cobro mensual (Express 2x)" : "Monthly Billing Renewal (2x Express)";
    case "ledger.detail":
      return lang === "es"
        ? `${service} ($${params.amount} x ${params.mult}x)`
        : `${service} ($${params.amount} x ${params.mult}x)`;
    case "ledger.dailyVisit":
      return lang === "es" ? "Visita diaria de miembro" : "Daily Member Visit";
    case "ledger.dailyVisitCap":
      return lang === "es" ? "Visita diaria de miembro (límite 1/día)" : "Daily Member Visit (1/day cap)";
    case "ledger.referralNamed":
      return lang === "es" ? `Bono por referido: ${params.name}` : `Referral Bonus: ${params.name}`;
    case "ledger.referral":
      return lang === "es" ? `Referido completado (${params.mult})` : `Friend Referral Completed (${params.mult})`;
    case "ledger.secondVisit":
      return lang === "es" ? "2.º lavado hoy (límite 1x/día)" : "2nd Wash Today (Daily 1x/day limit)";
    case "ledger.singleWash":
      return lang === "es"
        ? `Lavado sencillo Deluxe Detail ($${params.amount} x 1x)`
        : `Deluxe Detail Single Wash ($${params.amount} x 1x)`;
    case "ledger.signup":
      return lang === "es" ? "Bono de registro WashUp Rewards" : "WashUp Rewards Sign-Up Bonus";
    case "ledger.freeSplash":
      return lang === "es" ? "Quick Splash ($10 x 1x — 1.ª visita gratis)" : "Quick Splash ($10 x 1x — 1st visit free)";
    case "ledger.redeem":
      return lang === "es" ? `Canjeado: ${reward}` : `Redeemed: ${reward}`;
    default:
      return key;
  }
}

export function formatVoucherTitle(lang: Lang, key: string): string {
  if (key === "voucher.freeSplash") {
    return lang === "es" ? "Lavado Quick Splash gratis ($10)" : "Free Quick Splash Wash ($10)";
  }
  if (key === "voucher.airBottle") {
    return lang === "es" ? "Uso de botella de aromatizante gratis" : "Free Air Fragrance Bottle Use";
  }
  if (key.startsWith("reward.")) return rewardName(key.slice("reward.".length), lang);
  return rewardName(key, lang);
}

function offerFromParams(params: Record<string, string>): OfferSpec {
  return {
    id: params.offerId || "pause",
    kind: (params.kind as OfferSpec["kind"]) || "pause",
    tierKey: params.tierKey === "50" || params.tierKey === "30" || params.tierKey === "15" ? params.tierKey : undefined,
    pct: params.pct ? Number(params.pct) : undefined,
    price: params.price,
  };
}

export function formatTicketTitle(lang: Lang, key: string, params: Record<string, string>): string {
  if (key === "ticket.supply") {
    const item = supplyName(params.item || "", lang, params.scent);
    return lang === "es" ? `Producto: ${item}` : `Supply: ${item}`;
  }
  if (key === "ticket.alert") {
    return lang === "es" ? `Alerta: ${alertName(params.issue || "", lang)}` : `Alert: ${alertName(params.issue || "", lang)}`;
  }
  if (key === "ticket.detail") {
    if (params.summary) {
      return lang === "es" ? `Detail Your Way: ${params.summary}` : `Detail Your Way: ${params.summary}`;
    }
    return serviceName(params.service || "", lang);
  }
  if (key === "ticket.save") {
    const title = presentOffer(offerFromParams(params), lang).title;
    return lang === "es" ? `Retención exitosa: ${title}` : `Retention Save: ${title}`;
  }
  if (key === "ticket.cancel") {
    const reason = reasonLabel(params.reason || "", lang);
    return lang === "es"
      ? `Miembro canceló tras 3 ofertas (${reason})`
      : `Member Cancelled After 3 Save Offers (${reason})`;
  }
  return key;
}

export function formatLocation(lang: Lang, key: string, params: Record<string, string>): string {
  if (key === "bay") return lang === "es" ? `Bahía #${params.bay}` : `Bay #${params.bay}`;
  if (key === "tunnel") {
    const desc = `${params.color || ""} ${params.make || ""}`.trim();
    return lang === "es" ? `En el túnel: ${desc}` : `In Tunnel: ${desc}`;
  }
  if (key === "member") return lang === "es" ? "Cuenta de miembro" : "Member Account";
  if (key === "portal") return "WashAssist Portal";
  return key;
}

export function customerStatus(lang: Lang, status: TicketStatus): string {
  if (status === "NEW") return lang === "es" ? "Nuevo" : "New";
  if (status === "IN_PROGRESS") return lang === "es" ? "En camino" : "On My Way";
  return lang === "es" ? "Listo" : "Done";
}

export function staffStatus(status: TicketStatus): string {
  if (status === "NEW") return "New";
  if (status === "IN_PROGRESS") return "In Progress";
  return "Done";
}

export function timeAgo(iso: string, lang: Lang, now = new Date()): string {
  const diff = Math.max(0, now.getTime() - new Date(iso).getTime());
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return lang === "es" ? "ahora" : "Just now";
  if (minutes < 60) return lang === "es" ? `hace ${minutes} min` : `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return lang === "es" ? `hace ${hours} h` : `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 14) {
    if (lang === "es") return days === 1 ? "hace 1 día" : `hace ${days} días`;
    return days === 1 ? "1 day ago" : `${days} days ago`;
  }
  const weeks = Math.max(1, Math.round(days / 7));
  if (lang === "es") return weeks === 1 ? "hace 1 sem" : `hace ${weeks} sem`;
  return weeks === 1 ? "1 week ago" : `${weeks} weeks ago`;
}
