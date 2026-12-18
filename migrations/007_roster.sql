-- Replace the placeholder attendants in place so existing tickets keep their assignee ids.
update staff_members set name = 'Josh', role = 'Lead Associate'
where id = 'staff_carlos' and name is distinct from 'Josh';

update staff_members set name = 'Tony', role = 'Bay Attendant'
where id = 'staff_maya' and name is distinct from 'Tony';

update staff_members set name = 'Orlando', role = 'Site Lead'
where id = 'staff_luis' and name is distinct from 'Orlando';

-- Julz may already have a personal code. Insert the row only when it is missing.
insert into staff_members (id, name, role)
values ('staff_julz', 'Julz', 'Manager')
on conflict (id) do nothing;

insert into staff_members (id, name, role)
values ('staff_manuel', 'Manuel', 'Bay Attendant')
on conflict (id) do update set name = excluded.name, role = excluded.role;
