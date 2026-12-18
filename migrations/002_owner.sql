alter table customers add column owner_sub text;
alter table customers add column persona text;
create index customers_owner_persona_idx on customers (owner_sub, persona);

alter table wash_assist_events add column owner_sub text;
create index wash_assist_events_owner_idx on wash_assist_events (owner_sub, created_at desc);
