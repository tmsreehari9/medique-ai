create table public.staff_attendance(id uuid primary key default gen_random_uuid(),
 user_id uuid not null default auth.uid(), check_in timestamptz not null default now(), check_out timestamptz,
 check(check_out is null or check_out>check_in));
create unique index one_open_attendance on public.staff_attendance(user_id) where check_out is null;
create table public.staff_shifts(id uuid primary key default gen_random_uuid(),
 user_id uuid not null, shift_date date not null, kind text not null check(kind in('morning','evening','night')),
 assigned_by uuid default auth.uid(), unique(user_id,shift_date));
alter table public.staff_attendance enable row level security;
alter table public.staff_shifts enable row level security;
create policy own on public.staff_attendance for select using(user_id=auth.uid());
create policy own on public.staff_shifts for select using(user_id=auth.uid());

create function public.attendance_toggle() returns text
language plpgsql security definer set search_path=public as $$
begin
 if auth.uid() is null or has_role('patient') then raise exception 'Staff only'; end if;
 update staff_attendance set check_out=now() where user_id=auth.uid() and check_out is null and now()>check_in;
 if found then return 'checked_out'; end if;
 insert into staff_attendance(user_id) values(auth.uid()); return 'checked_in';
end $$;
create function public.assign_shift(p_email text,p_date date,p_kind text) returns void
language plpgsql security definer set search_path=public as $$
declare u uuid;
begin
 if not has_any_role(array['hr_manager','super_admin']::app_role[]) then raise exception 'Only HR can assign shifts'; end if;
 select id into u from profiles where lower(email)=lower(trim(p_email));
 if u is null then raise exception 'No staff member with that email'; end if;
 insert into staff_shifts(user_id,shift_date,kind) values(u,p_date,p_kind)
 on conflict(user_id,shift_date) do update set kind=excluded.kind,assigned_by=auth.uid();
end $$;
create function public.attendance_today() returns table(full_name text,check_in timestamptz,check_out timestamptz)
language plpgsql stable security definer set search_path=public as $$
begin
 if not has_any_role(array['hr_manager','super_admin']::app_role[]) then raise exception 'Only HR can view attendance'; end if;
 return query select p.full_name,a.check_in,a.check_out from staff_attendance a join profiles p on p.id=a.user_id
  where a.check_in>=date_trunc('day',now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata' order by a.check_in desc;
end $$;
