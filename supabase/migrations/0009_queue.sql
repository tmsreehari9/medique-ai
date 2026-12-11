-- 0009: queue management. Tokens are issued and moved ONLY through the functions below.
-- Ordering policy (initial, adjustable later): higher staff-set priority first, then
-- appointment holders by slot time (least(slot_start, check-in time)), walk-ins by arrival.
-- Emergency cases never enter this queue: they follow clinical triage in the emergency module.

create type public.token_status as enum ('waiting','called','in_consultation','completed','skipped','cancelled');

create or replace function public.today_ist() returns date language sql stable as
$$ select (now() at time zone 'Asia/Kolkata')::date $$;

create table public.queue_counters (
  doctor_id uuid not null references public.doctors(id) on delete cascade,
  queue_date date not null,
  last_number int not null default 0,
  primary key (doctor_id, queue_date)
);

create table public.queue_tokens (
  id uuid primary key default gen_random_uuid(),
  queue_date date not null,
  doctor_id uuid not null references public.doctors(id),
  department_id uuid not null references public.departments(id),
  patient_id uuid not null references public.patients(id),
  appointment_id uuid unique references public.appointments(id),
  token_number int not null check (token_number > 0),
  priority smallint not null default 0 check (priority in (0,1)),
  priority_reason text,
  status public.token_status not null default 'waiting',
  sort_time timestamptz not null,
  issued_at timestamptz not null default now(),
  called_at timestamptz, started_at timestamptz, completed_at timestamptz,
  issued_by uuid references public.profiles(id),
  unique (doctor_id, queue_date, token_number),
  check (priority = 0 or priority_reason is not null)
);
create unique index one_active_token_per_patient on public.queue_tokens (doctor_id, queue_date, patient_id)
  where status in ('waiting','called','in_consultation');
create index on public.queue_tokens (doctor_id, queue_date, status);
create index on public.queue_tokens (patient_id, queue_date);

create table public.queue_events (
  id bigint generated always as identity primary key,
  token_id uuid not null references public.queue_tokens(id) on delete cascade,
  event text not null,
  actor_id uuid,
  created_at timestamptz not null default now()
);

alter table public.queue_counters enable row level security;   -- no policies: functions only
alter table public.queue_tokens enable row level security;
alter table public.queue_events enable row level security;

create or replace function public.can_manage_queue(p_doctor uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.has_any_role(array['receptionist','hospital_admin','super_admin']::public.app_role[])
      or (public.has_role('doctor') and exists (select 1 from public.doctors d where d.id = p_doctor and d.user_id = auth.uid()))
$$;

create policy tokens_staff_read on public.queue_tokens for select using (public.can_manage_queue(doctor_id));
create policy tokens_patient_read on public.queue_tokens for select
  using (exists (select 1 from public.patients p where p.id = patient_id and p.user_id = auth.uid()));
create policy events_staff_read on public.queue_events for select
  using (exists (select 1 from public.queue_tokens t where t.id = token_id and public.can_manage_queue(t.doctor_id)));

create or replace function public.issue_token(
  p_appointment uuid default null, p_patient uuid default null, p_doctor uuid default null,
  p_priority boolean default false, p_priority_reason text default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare a public.appointments%rowtype; v_patient uuid; v_doctor uuid; v_dept uuid; v_sort timestamptz; v_num int; v_id uuid;
begin
  if not public.has_any_role(array['receptionist','hospital_admin','super_admin']::public.app_role[]) then raise exception 'forbidden'; end if;
  if p_priority and coalesce(btrim(p_priority_reason), '') = '' then raise exception 'priority_reason_required'; end if;

  if p_appointment is not null then
    select * into a from public.appointments where id = p_appointment for update;
    if not found then raise exception 'appointment_not_found'; end if;
    if a.status not in ('booked','confirmed') then raise exception 'appointment_not_checkable'; end if;
    if (a.slot_start at time zone 'Asia/Kolkata')::date <> public.today_ist() then raise exception 'appointment_not_today'; end if;
    v_patient := a.patient_id; v_doctor := a.doctor_id; v_dept := a.department_id; v_sort := least(a.slot_start, now());
  else
    if p_patient is null or p_doctor is null then raise exception 'missing_fields'; end if;
    select department_id into v_dept from public.doctors where id = p_doctor and is_active;
    if v_dept is null then raise exception 'doctor_unavailable'; end if;
    v_patient := p_patient; v_doctor := p_doctor; v_sort := now();
  end if;

  insert into public.queue_counters (doctor_id, queue_date, last_number) values (v_doctor, public.today_ist(), 1)
  on conflict (doctor_id, queue_date) do update set last_number = public.queue_counters.last_number + 1
  returning last_number into v_num;

  insert into public.queue_tokens (queue_date, doctor_id, department_id, patient_id, appointment_id, token_number, priority, priority_reason, sort_time, issued_by)
  values (public.today_ist(), v_doctor, v_dept, v_patient, p_appointment, v_num, case when p_priority then 1 else 0 end,
          case when p_priority then btrim(p_priority_reason) end, v_sort, auth.uid())
  returning id into v_id;

  if p_appointment is not null then update public.appointments set status = 'checked_in' where id = p_appointment; end if;
  insert into public.queue_events (token_id, event, actor_id) values (v_id, 'issued', auth.uid());
  return v_id;
exception when unique_violation then raise exception 'already_in_queue';
end $$;

create or replace function public.call_next_token(p_doctor uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if not public.can_manage_queue(p_doctor) then raise exception 'forbidden'; end if;
  if exists (select 1 from public.queue_tokens where doctor_id = p_doctor and queue_date = public.today_ist() and status in ('called','in_consultation'))
    then raise exception 'current_token_active'; end if;
  select id into v_id from public.queue_tokens
   where doctor_id = p_doctor and queue_date = public.today_ist() and status = 'waiting'
   order by priority desc, sort_time, token_number limit 1 for update skip locked;
  if v_id is null then raise exception 'queue_empty'; end if;
  update public.queue_tokens set status = 'called', called_at = now() where id = v_id;
  insert into public.queue_events (token_id, event, actor_id) values (v_id, 'called', auth.uid());
  return v_id;
end $$;

create or replace function public.set_token_status(p_token uuid, p_status public.token_status) returns void
language plpgsql security definer set search_path = public as $$
declare t public.queue_tokens%rowtype;
begin
  select * into t from public.queue_tokens where id = p_token for update;
  if not found then raise exception 'token_not_found'; end if;
  if not public.can_manage_queue(t.doctor_id) then raise exception 'forbidden'; end if;
  if not ((t.status = 'waiting' and p_status in ('cancelled','skipped'))
       or (t.status = 'called' and p_status in ('in_consultation','skipped'))
       or (t.status = 'in_consultation' and p_status = 'completed')) then raise exception 'invalid_transition'; end if;
  update public.queue_tokens set status = p_status,
    started_at = case when p_status = 'in_consultation' then now() else started_at end,
    completed_at = case when p_status = 'completed' then now() else completed_at end
   where id = p_token;
  if t.appointment_id is not null and p_status = 'in_consultation' then update public.appointments set status = 'in_consultation' where id = t.appointment_id; end if;
  if t.appointment_id is not null and p_status = 'completed' then update public.appointments set status = 'completed' where id = t.appointment_id; end if;
  insert into public.queue_events (token_id, event, actor_id) values (p_token, p_status::text, auth.uid());
end $$;

-- Average consultation length from the last 30 days; needs 5+ completed visits, else 10 minutes.
create or replace function public.avg_consult_minutes(p_doctor uuid) returns numeric
language sql stable security definer set search_path = public as $$
  select coalesce((select greatest(3, least(60, round(avg(extract(epoch from completed_at - started_at) / 60)::numeric, 1)))
                   from public.queue_tokens where doctor_id = p_doctor and status = 'completed'
                    and started_at is not null and completed_at > now() - interval '30 days'
                   having count(*) >= 5), 10)
$$;

-- Public display data. Token numbers only: no patient names or identifiers.
create or replace function public.queue_display()
returns table (doctor_id uuid, doctor_name text, department text, now_serving int, waiting_count int, next_tokens int[], est_wait_minutes int)
language sql stable security definer set search_path = public as $$
  with today as (select * from public.queue_tokens where queue_date = public.today_ist())
  select d.id, d.full_name, dp.name,
    (select t.token_number from today t where t.doctor_id = d.id and t.status in ('called','in_consultation') order by t.called_at desc limit 1),
    (select count(*)::int from today t where t.doctor_id = d.id and t.status = 'waiting'),
    coalesce((select array_agg(x.token_number) from (select t.token_number from today t where t.doctor_id = d.id and t.status = 'waiting'
              order by t.priority desc, t.sort_time, t.token_number limit 3) x), '{}'),
    round(((select count(*) from today t where t.doctor_id = d.id and t.status = 'waiting')
          + 0.5 * (select count(*) from today t where t.doctor_id = d.id and t.status in ('called','in_consultation')))
          * public.avg_consult_minutes(d.id))::int
  from public.doctors d join public.departments dp on dp.id = d.department_id
  where d.is_active and exists (select 1 from today t where t.doctor_id = d.id)
  order by dp.name, d.full_name
$$;

create or replace function public.my_active_token()
returns table (token_number int, status public.token_status, doctor_name text, department text, queue_position int, now_serving int, est_wait_minutes int)
language sql stable security definer set search_path = public as $$
  select m.token_number, m.status, d.full_name, dp.name,
    (select count(*)::int from public.queue_tokens o where o.doctor_id = m.doctor_id and o.queue_date = m.queue_date and o.status = 'waiting'
       and (o.priority > m.priority or (o.priority = m.priority and (o.sort_time, o.token_number) < (m.sort_time, m.token_number)))) + case when m.status = 'waiting' then 1 else 0 end,
    (select t.token_number from public.queue_tokens t where t.doctor_id = m.doctor_id and t.queue_date = m.queue_date and t.status in ('called','in_consultation') order by t.called_at desc limit 1),
    round((((select count(*) from public.queue_tokens o where o.doctor_id = m.doctor_id and o.queue_date = m.queue_date and o.status = 'waiting'
       and (o.priority > m.priority or (o.priority = m.priority and (o.sort_time, o.token_number) < (m.sort_time, m.token_number)))) )
       + case when exists (select 1 from public.queue_tokens t where t.doctor_id = m.doctor_id and t.queue_date = m.queue_date and t.status in ('called','in_consultation') and t.id <> m.id) then 0.5 else 0 end)
       * public.avg_consult_minutes(m.doctor_id))::int
  from public.queue_tokens m
  join public.patients p on p.id = m.patient_id and p.user_id = auth.uid()
  join public.doctors d on d.id = m.doctor_id join public.departments dp on dp.id = m.department_id
  where m.queue_date = public.today_ist() and m.status in ('waiting','called','in_consultation')
  order by m.issued_at desc limit 1
$$;

revoke all on function public.issue_token(uuid, uuid, uuid, boolean, text) from public, anon;
revoke all on function public.call_next_token(uuid) from public, anon;
revoke all on function public.set_token_status(uuid, public.token_status) from public, anon;
revoke all on function public.my_active_token() from public, anon;
grant execute on function public.issue_token(uuid, uuid, uuid, boolean, text) to authenticated;
grant execute on function public.call_next_token(uuid) to authenticated;
grant execute on function public.set_token_status(uuid, public.token_status) to authenticated;
grant execute on function public.my_active_token() to authenticated;
grant execute on function public.queue_display() to anon, authenticated;

do $$ begin alter publication supabase_realtime add table public.queue_tokens; exception when others then null; end $$;
