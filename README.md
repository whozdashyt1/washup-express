# WashUp Express

Mobile-first customer app and live staff dispatch console for WashUp Express at **8405 N. Houston Rosslyn Rd.**

The original click-through prototype is preserved at [`prototype/index.html`](prototype/index.html). This app keeps its branding (`#0B4F9C`, `#6BC048`), English/Spanish copy, loyalty rules, and the 3-step membership save ladder. Visits, points, and tickets are stored in Postgres so a reload does not wipe them.

## Run it

Node 20 or newer.

```bash
npm install
npm run dev
```

`npm run dev` starts the app. On this machine it keeps data in a local `.pglite/` folder. The published app uses its own Postgres database. Open [http://localhost:3000](http://localhost:3000) for the customer app and [http://localhost:3000/staff](http://localhost:3000/staff) for the booth tablet.

| Script | What it does |
| --- | --- |
| `npm run dev` | Start Next.js. The first request applies migrations locally |
| `npm run db:reset` | Delete the local `.pglite/` folder |
| `npm test` | Run Vitest against a temporary in-memory database |
| `npm run typecheck` | Run `tsc` |
| `npm run build` / `npm start` | Production build, apply hosted migrations when `DATABASE_URL` is set, then start the server |

No API keys are required. Do not commit a database URL.

## Accounts

The customer app starts with sign up and sign in. A visitor enters a name, a password of at least 8 characters, a phone number or email, and an optional license plate, then chooses WashUp Rewards or an Express Loyalty plan. Rewards starts with +100 points and a Free Quick Splash code. Express plans start as an active membership. Signing back in needs the same phone or email and that password. The session cookie keeps them signed in across reloads. Their points, tickets, and membership live in Postgres.

Each attendant clocks in at `/staff` with a personal code. Julz opens Manager with the default booth code `washup-manager-01` (or an optional `WASHUP_BOOTH_TOKEN` from App Secrets, at least 16 characters) and sets those codes. Julz, Josh, Tony, Orlando, and Manuel are already on the team list. A customer checks into a bay and is assigned to whoever on shift has the fewest active bays. The customer sees that attendant's name, can leave a tip, and taps Done when leaving. The attendant then gets a cleanup alert and checks each loaned item back in. A missing item, with the attendant's note, shows on the customer's home screen.

After clock-in, `/staff` shows supplies, bay alerts, paid details, retention saves, and cancellations. WashAssist visit, renewal, and referral checks stay on the staff page and look the member up by plate. **Start fresh** archives open tickets without deleting accounts. Seeded sample rows from the original prototype stay out of this queue. Manager unlock accepts `washup-manager-01` out of the box. A tunnel controller records the same visits through `/api/washassist/webhook` with `Authorization: Bearer` and the separate `WASHUP_WEBHOOK_TOKEN` value from [App Secrets](https://cursor.com/dashboard/apps/security/secrets).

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
| POST | `/api/auth/signup` | Create an account and start a session |
| POST | `/api/auth/signin` | Sign back in with phone or email and password |
| POST | `/api/auth/signout` | End the session |
| GET/PATCH | `/api/me` | The signed-in profile, points, ledger, vouchers, and tickets |
| POST | `/api/me/orders` | Supply, bay alert, or paid detail |
| POST | `/api/me/redemptions` | `{ "rewardId": "fragrance" }` |
| POST | `/api/me/retention` | `start`, `decline`, `accept`, `confirm-cancel` |
| GET | `/api/tickets?status=&kind=` | Live queue of real orders. Status is `NEW`, `IN_PROGRESS`, `DONE`, or `OPEN` |
| PATCH | `/api/tickets/:publicId` | `{ "status": "IN_PROGRESS", "assigneeId": "..." }` |
| POST | `/api/tickets/clear-done` | Archive finished tickets |
| POST | `/api/tickets/start-fresh` | Archive every open ticket |
| POST | `/api/staff/unlock` | Open the booth with the staff code |
| GET | `/api/staff` | Associates, after the booth is open |
| GET | `/api/washassist/events` | Activity log |
| POST | `/api/washassist/webhook` | WashAssist hook, looked up by plate |

Webhook body:

```json
{ "type": "visit", "plate": "TX-WUP8405" }
```

`type` is `visit`, `renewal`, `referral`, or `sync`. Identify the member with `plate` or `customerSlug`. The staff console buttons call this same endpoint.

Membership billing for a real plan still links out to [portalv3.wash.me/washup](https://portalv3.wash.me/washup). Plan prices match the prototype: Ultimate $39.99 ($25 single), Deluxe Detail $31.99 ($20), Shine & Go $26.99 ($15), Quick Splash $19.99 ($10).

## Project map

- `src/app` — customer route `/`, staff route `/staff`, REST handlers
- `src/lib` — loyalty math, save-offer ladder, EN/ES copy
- `src/server` — database access and the workflows the routes call
- `migrations/001_washup.sql` — customers, ledger, vouchers, tickets, staff, WashAssist events, retention sessions, and sample rows
- `tests` — rule tests plus database workflow tests

Locally the app uses an embedded database when `DATABASE_URL` is unset. The published host sets `DATABASE_URL` and applies the migrations during the build.
