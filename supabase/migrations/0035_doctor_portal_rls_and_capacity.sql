-- 0035: Align doctor portal RLS/RPCs with acting_doctor_id(), add capacity/break fields and patient lifecycle status.

create or replace function public.can_manage_queue(p_doctor uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.has_any_role(array['receptionist','hospital_admin','super_admin']::public.app_role[])
      or (public.has_role('doctor') and p_doctor = public.acting_doctor_id())
$$;

create or replace function public.consultation_doctor(p_token uuid) returns public.queue_tokens
language plpgsql stable security definer set search_path = public as $$
declare t public.queue_tokens;
begin
  select * into t from public.queue_tokens where id = p_token;
  if not found then raise exception 'token_not_found'; end if;
  if not public.has_role('doctor') or t.doctor_id is distinct from public.acting_doctor_id()
    then raise exception 'forbidden'; end if;
  return t;
end $$;

drop policy if exists cons_author_read on public.consultations;
create policy cons_author_read on public.consultations for select
  using (public.has_role('doctor') and doctor_id = public.acting_doctor_id());

create or replace function public.add_addendum(p_consultation uuid, p_note text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (
    select 1 from public.consultations c
    where c.id = p_consultation and c.status = 'final' and c.doctor_id = public.acting_doctor_id()
  ) then
    raise exception 'Only the authoring doctor can add an addendum to a finalised consultation';
  end if;
  insert into public.consultation_addenda(consultation_id, note) values (p_consultation, trim(p_note));
  insert into public.audit_logs(actor_id, action, table_name, record_id)
  values (auth.uid(), 'addendum_added', 'consultation_addenda', p_consultation::text);
end $$;

alter table public.departments
  add column if not exists consultation_minutes int not null default 15 check (consultation_minutes between 5 and 120);

alter table public.doctors
  add column if not exists daily_capacity int not null default 30 check (daily_capacity between 1 and 200),
  add column if not exists break_start time,
  add column if not exists break_end time,
  add column if not exists contact_phone text;

alter table public.patients
  add column if not exists account_status text not null default 'active' check (account_status in ('active', 'deactivated', 'deleted_pending')),
  add column if not exists deactivated_at timestamptz,
  add column if not exists deletion_requested_at timestamptz;

create or replace function public.get_available_slots(p_doctor uuid, p_date date)
returns table (slot_start timestamptz, slot_end timestamptz)
language sql stable security definer set search_path = public as $$
  with doc_info as (
    select d.id, d.daily_capacity, d.break_start, d.break_end,
      (select count(*) from public.appointments a
       where a.doctor_id = d.id
         and (a.slot_start at time zone 'Asia/Kolkata')::date = p_date
         and a.status not in ('cancelled','no_show')) as booked_count
    from public.doctors d
    where d.id = p_doctor and d.is_active
  )
  select s, s + make_interval(mins => ds.slot_minutes)
  from public.doctor_schedules ds
  join doc_info di on di.id = ds.doctor_id
  cross join lateral generate_series(
    (p_date + ds.start_time) at time zone 'Asia/Kolkata',
    (p_date + ds.end_time - make_interval(mins => ds.slot_minutes)) at time zone 'Asia/Kolkata',
    make_interval(mins => ds.slot_minutes)
  ) as s
  where ds.doctor_id = p_doctor
    and ds.is_active
    and ds.weekday = extract(dow from p_date)::smallint
    and di.booked_count < di.daily_capacity
    and s > now()
    and (
      di.break_start is null or di.break_end is null or di.break_end <= di.break_start
      or (s at time zone 'Asia/Kolkata')::time >= di.break_end
      or ((s + make_interval(mins => ds.slot_minutes)) at time zone 'Asia/Kolkata')::time <= di.break_start
    )
    and not exists (select 1 from public.doctor_leaves l
                    where l.doctor_id = p_doctor and p_date between l.start_date and l.end_date)
    and not exists (select 1 from public.appointments a
                    where a.doctor_id = p_doctor
                      and a.status not in ('cancelled','no_show')
                      and tstzrange(a.slot_start, a.slot_end) && tstzrange(s, s + make_interval(mins => ds.slot_minutes)))
  order by s
$$;

create or replace function public.request_account_deletion() returns void
language plpgsql security definer set search_path = public as $$
declare pid uuid;
begin
  select id into pid from public.patients where user_id = auth.uid();
  if pid is null then raise exception 'not_a_patient'; end if;
  update public.patients set account_status = 'deleted_pending', deletion_requested_at = now() where id = pid;
  insert into public.audit_logs(actor_id, action, table_name, record_id)
  values (auth.uid(), 'patient_deletion_requested', 'patients', pid::text);
end $$;
