-- 0005: appointments with database-enforced double-booking prevention
create sequence public.appointment_code_seq;

create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  appointment_code text not null unique,
  patient_id uuid not null references public.patients(id),
  doctor_id uuid not null references public.doctors(id),
  department_id uuid not null references public.departments(id),
  slot_start timestamptz not null,
  slot_end timestamptz not null,
  status public.appointment_status not null default 'booked',
  reason text,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (slot_end > slot_start),
  -- A doctor cannot have two active appointments that overlap.
  constraint no_doctor_overlap exclude using gist (
    doctor_id with =, tstzrange(slot_start, slot_end) with &&
  ) where (status not in ('cancelled','no_show')),
  -- A patient cannot be in two places at once.
  constraint no_patient_overlap exclude using gist (
    patient_id with =, tstzrange(slot_start, slot_end) with &&
  ) where (status not in ('cancelled','no_show'))
);
create index on public.appointments (doctor_id, slot_start);
create index on public.appointments (patient_id, slot_start desc);
create trigger trg_appointments_updated before update on public.appointments
  for each row execute function public.set_updated_at();

create table public.appointment_status_history (
  id bigint generated always as identity primary key,
  appointment_id uuid not null references public.appointments(id) on delete cascade,
  from_status public.appointment_status,
  to_status public.appointment_status not null,
  changed_by uuid,
  changed_at timestamptz not null default now()
);

create or replace function public.log_appointment_status() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' or new.status is distinct from old.status then
    insert into public.appointment_status_history(appointment_id, from_status, to_status, changed_by)
    values (new.id, case when tg_op = 'UPDATE' then old.status end, new.status, auth.uid());
  end if;
  return new;
end $$;
create trigger trg_appt_status after insert or update on public.appointments
  for each row execute function public.log_appointment_status();

-- Available slots for one doctor on one date (clinic time zone: Asia/Kolkata)
create or replace function public.get_available_slots(p_doctor uuid, p_date date)
returns table (slot_start timestamptz, slot_end timestamptz)
language sql stable security definer set search_path = public as $$
  select s, s + make_interval(mins => ds.slot_minutes)
  from public.doctor_schedules ds
  join public.doctors d on d.id = ds.doctor_id and d.is_active
  cross join lateral generate_series(
    (p_date + ds.start_time) at time zone 'Asia/Kolkata',
    (p_date + ds.end_time - make_interval(mins => ds.slot_minutes)) at time zone 'Asia/Kolkata',
    make_interval(mins => ds.slot_minutes)
  ) as s
  where ds.doctor_id = p_doctor
    and ds.is_active
    and ds.weekday = extract(dow from p_date)::smallint
    and s > now()
    and not exists (select 1 from public.doctor_leaves l
                    where l.doctor_id = p_doctor and p_date between l.start_date and l.end_date)
    and not exists (select 1 from public.appointments a
                    where a.doctor_id = p_doctor
                      and a.status not in ('cancelled','no_show')
                      and tstzrange(a.slot_start, a.slot_end) && tstzrange(s, s + make_interval(mins => ds.slot_minutes)))
  order by s
$$;

-- Patient books for themselves. Re-validates the slot server-side; the exclusion
-- constraint is the final guard against concurrent requests.
create or replace function public.book_appointment(p_doctor uuid, p_start timestamptz, p_reason text default null)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_patient uuid; v_dept uuid; v_end timestamptz; v_id uuid;
begin
  select id into v_patient from public.patients where user_id = auth.uid();
  if v_patient is null then raise exception 'not_a_patient'; end if;

  select s.slot_end into v_end
  from public.get_available_slots(p_doctor, (p_start at time zone 'Asia/Kolkata')::date) s
  where s.slot_start = p_start;
  if v_end is null then raise exception 'slot_unavailable'; end if;

  select department_id into v_dept from public.doctors where id = p_doctor;

  insert into public.appointments (appointment_code, patient_id, doctor_id, department_id,
                                   slot_start, slot_end, reason, created_by)
  values ('AP-' || to_char(now() at time zone 'Asia/Kolkata','YYMMDD') || '-' ||
          lpad(nextval('public.appointment_code_seq')::text, 5, '0'),
          v_patient, p_doctor, v_dept, p_start, v_end, p_reason, auth.uid())
  returning id into v_id;
  return v_id;
exception
  when exclusion_violation then raise exception 'slot_unavailable';
end $$;

create or replace function public.cancel_appointment(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_owner uuid;
begin
  select p.user_id into v_owner from public.appointments a
    join public.patients p on p.id = a.patient_id where a.id = p_id;
  if v_owner is distinct from auth.uid()
     and not public.has_any_role(array['receptionist','hospital_admin','super_admin']::public.app_role[]) then
    raise exception 'forbidden';
  end if;
  update public.appointments set status = 'cancelled'
   where id = p_id and status in ('booked','confirmed');
  if not found then raise exception 'cannot_cancel'; end if;
end $$;

revoke all on function public.book_appointment(uuid, timestamptz, text) from public, anon;
grant execute on function public.book_appointment(uuid, timestamptz, text) to authenticated;
revoke all on function public.cancel_appointment(uuid) from public, anon;
grant execute on function public.cancel_appointment(uuid) to authenticated;
grant execute on function public.get_available_slots(uuid, date) to anon, authenticated;

create trigger trg_audit_appointments after insert or update or delete on public.appointments
  for each row execute function public.audit_row();
