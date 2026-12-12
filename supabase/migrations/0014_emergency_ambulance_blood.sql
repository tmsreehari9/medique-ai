create table public.emergency_visits(id uuid primary key default gen_random_uuid(),
 patient_name text not null, complaint text not null,
 triage text not null default 'untriaged' check(triage in('untriaged','red','orange','yellow','green')),
 status text not null default 'waiting' check(status in('waiting','in_treatment','transferred','discharged')),
 arrived_at timestamptz not null default now(), registered_by uuid default auth.uid());
create table public.ambulances(id uuid primary key default gen_random_uuid(), vehicle_no text not null unique,
 driver text not null, status text not null default 'available' check(status in('available','dispatched','maintenance')));
create table public.ambulance_trips(id uuid primary key default gen_random_uuid(),
 ambulance_id uuid not null references public.ambulances(id), destination text not null,
 started_at timestamptz not null default now(), ended_at timestamptz);
create table public.blood_units(id uuid primary key default gen_random_uuid(),
 blood_group text not null check(blood_group in('A+','A-','B+','B-','AB+','AB-','O+','O-')),
 component text not null check(component in('whole_blood','red_cells','plasma','platelets')),
 expiry date not null, status text not null default 'available' check(status in('available','issued','discarded')),
 created_at timestamptz not null default now());
alter table public.emergency_visits enable row level security;
alter table public.ambulances enable row level security;
alter table public.ambulance_trips enable row level security;
alter table public.blood_units enable row level security;
create policy s on public.emergency_visits for select using(public.has_any_role(array['doctor','nurse','receptionist','super_admin']::public.app_role[]));
create policy s on public.ambulances for select using(public.has_any_role(array['doctor','nurse','receptionist','super_admin']::public.app_role[]));
create policy w on public.ambulances for all using(public.has_role('super_admin'));
create policy s on public.ambulance_trips for select using(public.has_any_role(array['doctor','nurse','receptionist','super_admin']::public.app_role[]));
create policy s on public.blood_units for select using(public.has_any_role(array['doctor','nurse','lab_technician','super_admin']::public.app_role[]));

-- Triage is a clinician's decision; software only records it.
create function public.er_step(p_id uuid default null,p_name text default null,p_complaint text default null,p_triage text default null,p_status text default null)
returns void language plpgsql security definer set search_path=public as $$
begin
 if p_id is null then
  if not has_any_role(array['doctor','nurse','receptionist','super_admin']::app_role[]) then raise exception 'Not allowed'; end if;
  insert into emergency_visits(patient_name,complaint) values(trim(p_name),trim(p_complaint));
 else
  if not has_any_role(array['doctor','nurse']::app_role[]) then raise exception 'Only clinicians set triage or status'; end if;
  update emergency_visits set triage=coalesce(p_triage,triage),status=coalesce(p_status,status) where id=p_id;
 end if;
end $$;
create function public.ambulance_step(p_id uuid,p_destination text default null)
returns void language plpgsql security definer set search_path=public as $$
declare a ambulances%rowtype;
begin
 if not has_any_role(array['nurse','receptionist','doctor','super_admin']::app_role[]) then raise exception 'Not allowed'; end if;
 select * into a from ambulances where id=p_id for update;
 if a.status='available' and coalesce(trim(p_destination),'')<>'' then
  update ambulances set status='dispatched' where id=p_id;
  insert into ambulance_trips(ambulance_id,destination) values(p_id,trim(p_destination));
 elsif a.status='dispatched' then
  update ambulances set status='available' where id=p_id;
  update ambulance_trips set ended_at=now() where ambulance_id=p_id and ended_at is null;
 else raise exception 'Ambulance cannot be dispatched (not available or no destination)'; end if;
end $$;
create function public.blood_step(p_action text,p_group text default null,p_component text default null,p_expiry date default null,p_unit uuid default null)
returns void language plpgsql security definer set search_path=public as $$
begin
 if p_action='add' then
  if not has_any_role(array['lab_technician','super_admin']::app_role[]) then raise exception 'Not allowed'; end if;
  if p_expiry<=current_date then raise exception 'Expiry must be in the future'; end if;
  insert into blood_units(blood_group,component,expiry) values(p_group,p_component,p_expiry);
 elsif p_action='issue' then
  if not has_any_role(array['doctor','nurse','lab_technician','super_admin']::app_role[]) then raise exception 'Not allowed'; end if;
  update blood_units set status='issued' where id=p_unit and status='available' and expiry>current_date;
  if not found then raise exception 'Unit unavailable or expired'; end if;
 else raise exception 'Unknown action'; end if;
end $$;
