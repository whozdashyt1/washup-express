const base = process.env.SMOKE_URL || "http://127.0.0.1:3000";

async function call(path, init) {
  const response = await fetch(`${base}${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers || {}) },
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(`${init?.method || "GET"} ${path} -> ${response.status} ${JSON.stringify(body)}`);
  }
  return body;
}

const health = await call("/api/health");
if (health.location !== "8405 N. Houston Rosslyn Rd.") throw new Error("Missing Houston location");

await call("/api/demo/reset", { method: "POST" });
const customers = await call("/api/customers");
const slugs = customers.customers.map((customer) => customer.slug);
for (const slug of ["guest-jordan", "rewards-alex", "express-sarah"]) {
  if (!slugs.includes(slug)) throw new Error(`Missing persona ${slug}`);
}

const before = await call("/api/customers/express-sarah");
const order = await call("/api/customers/express-sarah/orders", {
  method: "POST",
  body: JSON.stringify({ type: "supply", supplyId: "apc", isParked: true, selectedBay: 7 }),
});
const again = await call("/api/customers/express-sarah");
if (!again.customer.tickets.some((ticket) => ticket.publicId === order.publicId)) {
  throw new Error("Supply ticket did not persist");
}
if (again.customer.points !== before.customer.points) throw new Error("A free supply changed points");

const staff = await call("/api/staff");
const carlos = staff.staff.find((member) => member.name === "Carlos");
await call(`/api/tickets/${order.publicId}`, {
  method: "PATCH",
  body: JSON.stringify({ status: "IN_PROGRESS", assigneeId: carlos.id }),
});
const queue = await call("/api/tickets?status=IN_PROGRESS");
if (!queue.tickets.some((ticket) => ticket.publicId === order.publicId)) throw new Error("Ticket did not advance");

const visit = await call("/api/washassist/webhook", {
  method: "POST",
  body: JSON.stringify({ type: "visit", plate: "TX-WUP8405" }),
});
if (visit.pointsAwarded !== 25) throw new Error(`Expected +25, got ${visit.pointsAwarded}`);
const afterReload = await call("/api/customers/express-sarah");
if (afterReload.customer.points !== before.customer.points + 25) throw new Error("Visit points did not persist");

let session = await call("/api/customers/express-sarah/retention", {
  method: "POST",
  body: JSON.stringify({ action: "start", reason: "price" }),
});
if (session.offers.length !== 3) throw new Error("Save ladder was not 3 offers");
session = await call("/api/customers/express-sarah/retention", {
  method: "POST",
  body: JSON.stringify({ action: "accept", sessionId: session.sessionId }),
});
if (!session.customer.annualOffers["50"].used) throw new Error("50% offer was not consumed");

const home = await fetch(`${base}/`);
const staffPage = await fetch(`${base}/staff`);
const manifest = await fetch(`${base}/manifest.webmanifest`);
if (!home.ok || !staffPage.ok || !manifest.ok) throw new Error("Pages or manifest failed");
const html = await home.text();
if (!html.includes("WashUp")) throw new Error("Customer app shell missing");

console.log("Smoke test passed");
