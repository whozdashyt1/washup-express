import type { SaveReason } from "@/lib/constants";
import type { CustomerDTO } from "@/lib/types";
import { presentOffer, buildSaveOfferSpecs, offerConsumesAnnualTier, offerPausesMembership, type OfferSpec } from "@/lib/retention";
import { newId, sql, withTransaction } from "./db";
import { ApiError } from "./errors";
import { customerLabel, getCustomer, logEvent, nextPublicId, ownedCustomer, storedPublicId } from "./customers";
import { annualOffers, type Row } from "./serialize";

type RetentionView = {
  sessionId: string;
  step: "offer" | "final";
  offerIndex: number;
  reason: string;
  offers: OfferSpec[];
  customer: CustomerDTO;
};

function parseOffers(json: string): OfferSpec[] {
  const parsed = JSON.parse(json) as OfferSpec[];
  return Array.isArray(parsed) ? parsed : [];
}

async function loadSession(owner: string, persona: string, sessionId: string) {
  const rows = await sql<Row>(
    `select s.*, coalesce(c.persona, c.slug) as customer_slug
     from retention_sessions s
     join customers c on c.id = s.customer_id
     where s.id = $1 and c.owner_sub = $2 and c.persona = $3`,
    [sessionId, owner, persona],
  );
  const session = rows[0];
  if (!session || session.customer_slug !== persona) throw new ApiError(404, "NOT_FOUND");
  if (session.status !== "OPEN") throw new ApiError(400, "INVALID");
  return session;
}

export async function startRetention(owner: string, persona: string, reason: SaveReason, now = new Date()) {
  const customer = await ownedCustomer(owner, persona);
  const customers = customer ? [customer] : [];
  if (!customer) throw new ApiError(404, "NOT_FOUND");
  if (customer.tier !== "EXPRESS" || (customer.membership_status !== "ACTIVE" && customer.membership_status !== "PAUSED")) {
    throw new ApiError(400, "NOT_MEMBER");
  }
  const saves = await sql<Row>("select * from annual_save_usages where customer_id = $1", [customer.id]);
  const usage = annualOffers(saves, now);
  const offers = buildSaveOfferSpecs({
    reason,
    planPriceCents: Number(customer.plan_price_cents),
    used: { "50": usage["50"].used, "30": usage["30"].used, "15": usage["15"].used },
  });

  await sql(`update retention_sessions set status = 'CLOSED', step = 'closed', updated_at = now() where customer_id = $1 and status = 'OPEN'`, [
    customer.id,
  ]);
  const created = await sql<Row>(
    `insert into retention_sessions (id, customer_id, reason, offer_index, step, offers_json, status)
     values ($1, $2, $3, 0, 'offer', $4, 'OPEN') returning *`,
    [newId(), customer.id, reason, JSON.stringify(offers)],
  );

  const view: RetentionView = {
    sessionId: String(created[0].id),
    step: "offer",
    offerIndex: 0,
    reason,
    offers,
    customer: await getCustomer(owner, persona),
  };
  return view;
}

export async function declineRetention(owner: string, persona: string, sessionId: string) {
  const session = await loadSession(owner, persona, sessionId);
  const offers = parseOffers(String(session.offers_json));
  const nextIndex = Number(session.offer_index) + 1;
  const step: "offer" | "final" = nextIndex < offers.length ? "offer" : "final";
  const offerIndex = Math.min(nextIndex, Math.max(offers.length - 1, 0));
  const updated = await sql<Row>(
    `update retention_sessions set offer_index = $2, step = $3, updated_at = now() where id = $1 returning *`,
    [session.id, offerIndex, step],
  );
  const view: RetentionView = {
    sessionId: String(updated[0].id),
    step,
    offerIndex: Number(updated[0].offer_index),
    reason: String(updated[0].reason),
    offers,
    customer: await getCustomer(owner, persona),
  };
  return view;
}

export async function acceptRetention(owner: string, persona: string, sessionId: string, newPlate?: string, now = new Date()) {
  const session = await loadSession(owner, persona, sessionId);
  if (session.step !== "offer") throw new ApiError(400, "INVALID");
  const offers = parseOffers(String(session.offers_json));
  const offer = offers[Number(session.offer_index)];
  if (!offer) throw new ApiError(400, "INVALID");
  const english = presentOffer(offer, "en");

  const ticket = await withTransaction(async (query) => {
    if (offerConsumesAnnualTier(offer)) {
      await query(
        `insert into annual_save_usages (id, customer_id, tier_key, used_at) values ($1, $2, $3, $4)
         on conflict (customer_id, tier_key) do update set used_at = excluded.used_at`,
        [newId(), session.customer_id, offer.tierKey, now],
      );
    }
    const plate = offer.kind === "transfer" && newPlate?.trim() ? newPlate.trim().toUpperCase() : null;
    const status = offerPausesMembership(offer) ? "PAUSED" : null;
    await query(
      `update customers set
         membership_status = coalesce($2, membership_status),
         plate = coalesce($3, plate),
         last_retention_note = $4,
         updated_at = now()
       where id = $1`,
      [session.customer_id, status, plate, english.title],
    );
    await query(`update retention_sessions set status = 'SAVED', step = 'saved', updated_at = now() where id = $1`, [session.id]);
    const fresh = (await query<Row>("select * from customers where id = $1", [session.customer_id]))[0];
    const publicId = await nextPublicId(query, owner, "S");
    await query(
      `insert into tickets (
        id, public_id, kind, title_key, title_params, price_label, paid, location_key, location_params,
        customer_id, customer_label, status
      ) values ($1, $2, 'save', 'ticket.save', $3, 'Saved', false, 'member', '{}', $4, $5, 'NEW')`,
      [
        newId(),
        storedPublicId(owner, publicId),
        JSON.stringify({
          offerId: offer.id,
          kind: offer.kind,
          tierKey: offer.tierKey ?? "",
          pct: offer.pct ? String(offer.pct) : "",
          price: offer.price ?? "",
        }),
        fresh.id,
        customerLabel({ name: String(fresh.name), tier: String(fresh.tier), plate: String(fresh.plate) }),
      ],
    );
    return publicId;
  });

  await logEvent({
    type: "retention",
    owner,
    customerId: String(session.customer_id),
    message: `Retention Save SUCCESS: Member accepted '${english.title}' (reason: ${session.reason}).`,
    payload: { offerId: offer.id, publicId: ticket },
  });
  return { customer: await getCustomer(owner, persona), publicId: ticket, offer };
}

export async function confirmCancellation(owner: string, persona: string, sessionId: string) {
  const session = await loadSession(owner, persona, sessionId);
  if (session.step !== "final") throw new ApiError(400, "INVALID");

  const ticket = await withTransaction(async (query) => {
    await query(`update customers set membership_status = 'CANCELLED', updated_at = now() where id = $1`, [session.customer_id]);
    await query(`update retention_sessions set status = 'CANCELLED', step = 'cancelled', updated_at = now() where id = $1`, [session.id]);
    const fresh = (await query<Row>("select * from customers where id = $1", [session.customer_id]))[0];
    const publicId = await nextPublicId(query, owner, "C");
    await query(
      `insert into tickets (
        id, public_id, kind, title_key, title_params, price_label, paid, location_key, location_params,
        customer_id, customer_label, status
      ) values ($1, $2, 'cancel', 'ticket.cancel', $3, 'Action', false, 'portal', '{}', $4, $5, 'NEW')`,
      [
        newId(),
        storedPublicId(owner, publicId),
        JSON.stringify({ reason: session.reason }),
        fresh.id,
        customerLabel({ name: String(fresh.name), tier: String(fresh.tier), plate: String(fresh.plate) }),
      ],
    );
    return publicId;
  });

  await logEvent({
    type: "cancel",
    owner,
    customerId: String(session.customer_id),
    message: "Membership CANCELLED after declining all 3 save offers. Syncing cancellation to WashAssist.",
    payload: { reason: session.reason, publicId: ticket },
  });
  return { customer: await getCustomer(owner, persona), publicId: ticket };
}
