alter table customers add column email text not null default '';
alter table customers add column is_sample boolean not null default false;

create table customer_sessions (
  token_hash text primary key,
  customer_id text not null references customers (id) on delete cascade,
  created_at timestamptz not null default now()
);

update customers
set is_sample = true
where id in ('cust_jordan', 'cust_alex', 'cust_sarah')
   or slug in ('guest-jordan', 'rewards-alex', 'express-sarah')
   or persona in ('guest-jordan', 'rewards-alex', 'express-sarah');
