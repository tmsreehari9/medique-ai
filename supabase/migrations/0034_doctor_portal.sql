-- Shared doctor-portal login + individual PIN. Every doctor-specific action must use the verified doctor, never a URL or name.
create table public.doctor_access_pins(doctor_id uuid primary key references public.doctors(id) on delete cascade,
 pin_hash text not null, failed_attempts int not null default 0, locked_until timestamptz, updated_at timestamptz not null default now());
create table public.doctor_portal_sessions(id uuid primary key default gen_random_uuid(),
 doctor_id uuid not null references public.doctors(id), auth_user uuid not null default auth.uid(),
 started_at timestamptz not null default now(), expires_at timestamptz not null default now()+interval '8 hours', ended_at timestamptz);
create index on public.doctor_portal_sessions(auth_user) where ended_at is null;
alter table public.doctor_access_pins enable row level security;
alter table public.doctor_portal_sessions enable row level security;  -- no policies: reachable only through the functions below

create function public.set_doctor_pin(p_doctor uuid,p_pin text) returns void
language plpgsql security definer set search_path=public,extensions as $$
begin
 if not has_role('super_admin') then raise exception 'Only the administrator can set doctor PINs'; end if;
 if p_pin !~ '^[0-9]{6}$' then raise exception 'PIN must be exactly 6 digits'; end if;
 insert into doctor_access_pins(doctor_id,pin_hash) values(p_doctor,crypt(p_pin,gen_salt('bf')))
 on conflict(doctor_id) do update set pin_hash=excluded.pin_hash,failed_attempts=0,locked_until=null,updated_at=now();
 insert into audit_logs(actor_id,action,table_name,record_id) values(auth.uid(),'doctor_pin_set','doctor_access_pins',p_doctor::text);
end $$;

create function public.doctor_portal_list() returns table(id uuid,full_name text,specialization text)
language plpgsql stable security definer set search_path=public as $$
begin
 if not has_role('doctor') then raise exception 'Not allowed'; end if;
 return query select d.id,d.full_name,d.specialization from doctors d where d.is_active order by d.full_name;
end $$;

create function public.start_doctor_session(p_doctor uuid,p_pin text) returns uuid
language plpgsql security definer set search_path=public,extensions as $$
declare k doctor_access_pins%rowtype; sid uuid;
begin
 if not has_role('doctor') then raise exception 'Not allowed'; end if;
 select * into k from doctor_access_pins where doctor_id=p_doctor for update;
 if not found then raise exception 'No PIN is set for this doctor. Ask the administrator.'; end if;
 if k.locked_until is not null and k.locked_until>now() then raise exception 'Too many wrong attempts. Try again later.'; end if;
 if k.pin_hash<>crypt(p_pin,k.pin_hash) then
  update doctor_access_pins set failed_attempts=failed_attempts+1,
   locked_until=case when failed_attempts+1>=5 then now()+interval '15 minutes' end,
   failed_attempts=case when failed_attempts+1>=5 then 0 else failed_attempts+1 end where doctor_id=p_doctor;
  insert into audit_logs(actor_id,action,table_name,record_id) values(auth.uid(),'doctor_pin_failed','doctor_portal_sessions',p_doctor::text);
  raise exception 'Incorrect PIN';
 end if;
 update doctor_access_pins set failed_attempts=0,locked_until=null where doctor_id=p_doctor;
 update doctor_portal_sessions set ended_at=now() where auth_user=auth.uid() and ended_at is null;
 insert into doctor_portal_sessions(doctor_id) values(p_doctor) returning id into sid;
 insert into audit_logs(actor_id,action,table_name,record_id) values(auth.uid(),'doctor_session_started','doctor_portal_sessions',p_doctor::text);
 return sid;
end $$;

-- The verified doctor for this login: the PIN-verified session, else the account's own doctor profile.
create function public.acting_doctor_id() returns uuid language sql stable security definer set search_path=public as $$
 select coalesce(
  (select doctor_id from doctor_portal_sessions where auth_user=auth.uid() and ended_at is null and expires_at>now() order by started_at desc limit 1),
  (select id from doctors where user_id=auth.uid())) $$;
create function public.end_doctor_session() returns void language sql security definer set search_path=public as $$
 update doctor_portal_sessions set ended_at=now() where auth_user=auth.uid() and ended_at is null $$;
