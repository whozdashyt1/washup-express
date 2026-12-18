alter table staff_members add column code_hash text not null default '';
alter table staff_members add column clocked_in_at timestamptz;

insert into staff_members (id, name, role)
values ('staff_julz', 'Julz', 'Manager')
on conflict (id) do nothing;

create table bay_sessions (
  id text primary key,
  customer_id text not null references customers (id) on delete cascade,
  bay integer not null,
  staff_id text references staff_members (id) on delete set null,
  status text not null default 'ACTIVE',
  departed_at timestamptz,
  closed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index bay_sessions_open_idx on bay_sessions (status, staff_id);

create table bay_items (
  id text primary key,
  session_id text not null references bay_sessions (id) on delete cascade,
  item_key text not null,
  label text not null,
  status text not null default 'OUT',
  note text not null default '',
  created_at timestamptz not null default now()
);

create table tips (
  id text primary key,
  session_id text not null references bay_sessions (id) on delete cascade,
  staff_id text references staff_members (id) on delete set null,
  customer_id text not null references customers (id) on delete cascade,
  amount_cents integer not null,
  created_at timestamptz not null default now()
);

create table customer_notices (
  id text primary key,
  customer_id text not null references customers (id) on delete cascade,
  session_id text references bay_sessions (id) on delete set null,
  kind text not null,
  body text not null,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index customer_notices_open_idx on customer_notices (customer_id, read_at);
