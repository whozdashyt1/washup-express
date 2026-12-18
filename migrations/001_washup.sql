create table customers (
  id text primary key,
  slug text not null unique,
  name text not null,
  phone text not null default '',
  plate text not null default '',
  vehicle_make text not null default '',
  vehicle_color text not null default '',
  tier text not null,
  enrolled boolean not null default false,
  points integer not null default 0,
  membership_status text not null default 'NONE',
  plan_name text not null default '',
  plan_price_cents integer not null default 0,
  single_wash_price_cents integer not null default 0,
  monthly_washes integer not null default 0,
  daily_visit_awarded_on text,
  referral_code text not null default '',
  fragrance_scent text not null default 'Cherry Scent',
  is_parked boolean not null default true,
  selected_bay integer not null default 7,
  free_wash_code text,
  last_retention_note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table staff_members (
  id text primary key,
  name text not null unique,
  role text not null,
  active boolean not null default true
);

create table ledger_entries (
  id text primary key,
  customer_id text not null references customers (id) on delete cascade,
  label_key text not null,
  label_params text not null default '{}',
  points integer not null,
  created_at timestamptz not null default now()
);
create index ledger_entries_customer_idx on ledger_entries (customer_id, created_at desc);

create table vouchers (
  id text primary key,
  customer_id text not null references customers (id) on delete cascade,
  title_key text not null,
  code text not null,
  used boolean not null default false,
  created_at timestamptz not null default now()
);

create table annual_save_usages (
  id text primary key,
  customer_id text not null references customers (id) on delete cascade,
  tier_key text not null,
  used_at timestamptz not null default now(),
  unique (customer_id, tier_key)
);

create table tickets (
  id text primary key,
  public_id text not null unique,
  kind text not null,
  title_key text not null,
  title_params text not null default '{}',
  price_label text not null default '$0.00',
  paid boolean not null default false,
  location_key text not null,
  location_params text not null default '{}',
  customer_id text not null references customers (id) on delete cascade,
  customer_label text not null,
  status text not null default 'NEW',
  assignee_id text references staff_members (id) on delete set null,
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index tickets_status_idx on tickets (status, archived);
create index tickets_customer_idx on tickets (customer_id, created_at desc);

create table wash_assist_events (
  id text primary key,
  type text not null,
  message text not null,
  payload text not null default '{}',
  customer_id text references customers (id) on delete set null,
  created_at timestamptz not null default now()
);
create index wash_assist_events_created_idx on wash_assist_events (created_at desc);

create table retention_sessions (
  id text primary key,
  customer_id text not null references customers (id) on delete cascade,
  reason text not null,
  offer_index integer not null default 0,
  step text not null default 'offer',
  offers_json text not null,
  status text not null default 'OPEN',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

insert into staff_members (id, name, role) values
  ('staff_carlos', 'Carlos', 'Lead Associate'),
  ('staff_maya', 'Maya', 'Bay Attendant'),
  ('staff_luis', 'Luis', 'Site Lead');

insert into customers (
  id, slug, name, phone, plate, vehicle_make, vehicle_color, tier, enrolled, points,
  membership_status, plan_name, plan_price_cents, single_wash_price_cents, monthly_washes,
  referral_code, fragrance_scent, is_parked, selected_bay
) values
  ('cust_jordan', 'guest-jordan', 'Jordan Hale', '', '', '', '', 'NEW', false, 0, 'NONE', '', 0, 0, 0, '', 'Cherry Scent', true, 1),
  ('cust_alex', 'rewards-alex', 'Alex Rivera', '832-555-0148', 'TX-RWD221', 'Honda Accord', 'Gray', 'REWARDS', true, 340, 'NONE', '', 0, 0, 0, 'WASH-ALEX', 'New Car Scent', true, 3),
  ('cust_sarah', 'express-sarah', 'Sarah M.', '832-555-0188', 'TX-WUP8405', 'Toyota Camry', 'White', 'EXPRESS', true, 1420, 'ACTIVE', 'Ultimate WashUp', 3999, 2500, 4, 'WASH-SARAH', 'Cherry Scent', true, 7);

insert into ledger_entries (id, customer_id, label_key, label_params, points, created_at) values
  ('led_sarah_renewal', 'cust_sarah', 'ledger.renewalBonus', '{}', 400, now() - interval '49 hours'),
  ('led_sarah_detail', 'cust_sarah', 'ledger.detail', '{"service":"hand-dry","amount":"12","mult":"2"}', 240, now() - interval '121 hours'),
  ('led_sarah_visit', 'cust_sarah', 'ledger.dailyVisit', '{}', 25, now() - interval '123 hours'),
  ('led_sarah_referral', 'cust_sarah', 'ledger.referralNamed', '{"name":"Marco R."}', 250, now() - interval '360 hours'),
  ('led_alex_wash', 'cust_alex', 'ledger.singleWash', '{"amount":"20"}', 200, now() - interval '74 hours'),
  ('led_alex_signup', 'cust_alex', 'ledger.signup', '{}', 100, now() - interval '336 hours'),
  ('led_alex_splash', 'cust_alex', 'ledger.freeSplash', '{}', 40, now() - interval '339 hours');

insert into vouchers (id, customer_id, title_key, code, created_at) values
  ('vch_air', 'cust_sarah', 'voucher.airBottle', 'WUP-AIR92', now() - interval '240 hours');

insert into tickets (
  id, public_id, kind, title_key, title_params, price_label, paid, location_key, location_params,
  customer_id, customer_label, status, assignee_id, created_at
) values (
  'tkt_104', 'T-104', 'detail', 'ticket.detail', '{"service":"rims"}', '$15.00', true, 'bay', '{"bay":"4"}',
  'cust_sarah', 'Sarah M. (Express 2x · TX-WUP8405)', 'IN_PROGRESS', 'staff_carlos', now() - interval '2 minutes'
);

insert into wash_assist_events (id, type, message, customer_id, created_at) values (
  'evt_sync', 'sync', 'WashAssist sync ready: portalv3.wash.me/washup linked for membership billing.', 'cust_sarah', now() - interval '1 hour'
);
