alter table customers add column first_name text not null default '';
alter table customers add column last_name text not null default '';
alter table customers add column sms_consent boolean not null default false;

update customers
set first_name = split_part(trim(name), ' ', 1),
    last_name = case
      when position(' ' in trim(name)) > 0 then btrim(substr(trim(name), position(' ' in trim(name)) + 1))
      else ''
    end
where first_name = '' and last_name = '' and trim(name) <> '';
