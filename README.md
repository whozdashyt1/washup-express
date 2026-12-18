# WashUp Express

Mobile-first customer app and live staff dispatch console for WashUp Express at **8405 N. Houston Rosslyn Rd.**

The original click-through prototype is preserved at [`prototype/index.html`](prototype/index.html). This app keeps its branding (`#0B4F9C`, `#6BC048`), English/Spanish copy, loyalty rules, and the 3-step membership save ladder, and stores them in SQLite so a reload does not wipe the visit.

## Run it

Node 20 or newer.

```bash
npm install
npm run dev
```

`npm run dev` creates the local SQLite database and loads sample data the first time. Open [http://localhost:3000](http://localhost:3000) for the customer app and [http://localhost:3000/staff](http://localhost:3000/staff) for the booth tablet.

| Script | What it does |
| --- | --- |
| `npm run dev` | Ensure the database, seed it if empty, start Next.js |
| `npm run db:reset` | Wipe SQLite and load the sample data again |
| `npm run db:seed` | Re-seed, replacing current rows |
| `npm test` | Apply the schema to a throwaway database and run Vitest |
| `npm run typecheck` | Generate the Prisma client and run `tsc` |
| `npm run build` / `npm start` | Production build and server |

No external accounts or API keys are required. The database file is `prisma/dev.db` (gitignored).

## Demo accounts

The bar at the top switches the signed-in customer with no password. **Reset demo** restores points, tickets, and save-offer usage.

| Button | Who | What to try |
| --- | --- | --- |
| New Visitor | Jordan Hale | Enroll with phone + plate. That issues +100 points and a single-use Free Quick Splash code. |
| WashUp Rewards (1x) | Alex Rivera · `TX-RWD221` · 340 pts | Pay-per-wash. Tunnel visits earn 10 points per $1. |
| Express Loyalty (2x) | Sarah M. · `TX-WUP8405` · 1,420 pts | Ultimate WashUp at $39.99/mo. One awarded member visit per Houston day. |
| Staff Alerts | Carlos, Maya, Luis | Live queue for supplies, bay alerts, paid details, retention saves, and cancellations. |

The customer app is a phone layout on a desktop and full-bleed on a phone. EN/ES switches the customer experience, including the save-offer ladder. Add it to a home screen from the browser install prompt (manifest, icons, and a small service worker are included).

## Business rules

- **New visitor:** phone and plate are required. Enrollment creates a WashUp Rewards member, +100 points, and voucher `FREE-QS-####`.
- **WashUp Rewards (1x):** 10 points per dollar on paid details. A simulated tunnel visit records a $20 Deluxe Detail single wash (+200 points).
- **Express Loyalty (2x):** +25 points for the first wash of the Houston day (`America/Chicago`) and 0 points for another wash that same day. Details earn 2x (20 points per dollar). A monthly renewal webhook adds +400 points. Referrals pay +500 points (Rewards pays +250).
- **Save ladder:** a member can see up to three offers. Traveling or moving leads with a $0 pause, a new vehicle leads with a free plate transfer, and a quality complaint leads with a free re-wash. Otherwise the ladder is 50% off, then 30% off, then 15% off. Each percent can be used once per 365 days; a used tier shows its fallback (Quick Splash downgrade, free rims credit, or a one-month pause). Declining all three offers cancels the membership, opens a staff cancellation ticket, and writes a WashAssist sync event.
- **Dispatch:** tickets move New → In Progress → Done. Starting a ticket requires an assigned associate. Clear Done archives finished tickets.

## API

All routes are JSON and uncached. Useful ones:

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Process check and site address |
| GET | `/api/customers` | Demo customer summaries |
| GET/PATCH | `/api/customers/:slug` | Profile, points, ledger, vouchers, tickets |
| POST | `/api/customers/:slug/enroll` | Phone + plate enrollment |
| GET | `/api/customers/:slug/membership` | Plan, wash value, annual save usage |
| GET | `/api/customers/:slug/loyalty` | Points, multiplier, ledger |
| POST | `/api/customers/:slug/redemptions` | `{ "rewardId": "fragrance" }` |
| POST | `/api/customers/:slug/orders` | Supply, bay alert, or paid detail |
| POST | `/api/customers/:slug/retention` | `start`, `decline`, `accept`, `confirm-cancel` |
| GET | `/api/tickets?status=&kind=` | Live queue. Status is `NEW`, `IN_PROGRESS`, `DONE`, or `OPEN` |
| PATCH | `/api/tickets/:publicId` | `{ "status": "IN_PROGRESS", "assigneeId": "..." }` |
| POST | `/api/tickets/clear-done` | Archive finished tickets |
| GET | `/api/staff` | Associates |
| GET | `/api/washassist/events` | Activity log |
| POST | `/api/washassist/webhook` | Future WashAssist hook |
| POST | `/api/washassist/simulate` | Same events, marked as simulation |
| POST | `/api/demo/reset` | Restore sample data |

Webhook body:

```json
{ "type": "visit", "plate": "TX-WUP8405" }
```

`type` is `visit`, `renewal`, `referral`, or `sync`. Identify the member with `plate` or `customerSlug`. The staff console buttons call this same endpoint.

Membership billing for a real plan still links out to [portalv3.wash.me/washup](https://portalv3.wash.me/washup). Plan prices match the prototype: Ultimate $39.99 ($25 single), Deluxe Detail $31.99 ($20), Shine & Go $26.99 ($15), Quick Splash $19.99 ($10).

## Project map

- `src/app` — customer route `/`, staff route `/staff`, REST handlers
- `src/lib` — loyalty math, save-offer ladder, EN/ES copy
- `src/server` — Prisma access and the workflows the routes call
- `prisma/schema.prisma` — customers, ledger, vouchers, tickets, staff, WashAssist events, retention sessions
- `tests` — rule tests plus database workflow tests

SQLite is a single-file database for one app server. Point `DATABASE_URL` at that file; Prisma reads it from `.env`.
