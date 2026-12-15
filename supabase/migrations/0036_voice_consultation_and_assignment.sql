-- 0036: Voice consultation registration sessions and AI automatic doctor assignment.

create table if not exists public.voice_consultation_sessions (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid references public.patients(id) on delete cascade,
  auth_user uuid not null default auth.uid(),
  language text not null default 'en-IN',
  consent_given boolean not null default false,
  consent_at timestamptz,
  status text not null default 'in_progress' check (status in ('in_progress', 'completed', 'emergency', 'abandoned')),
  emergency_flagged boolean not null default false,
  structured_data jsonb not null default '{}'::jsonb,
  transcript jsonb not null default '[]'::jsonb,
  assigned_doctor_id uuid references public.doctors(id),
  appointment_id uuid references public.appointments(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_voice_sessions_user on public.voice_consultation_sessions(auth_user, created_at desc);
drop trigger if exists trg_voice_sessions_updated on public.voice_consultation_sessions;
create trigger trg_voice_sessions_updated before update on public.voice_consultation_sessions
  for each row execute function public.set_updated_at();

alter table public.voice_consultation_sessions enable row level security;

drop policy if exists voice_own_all on public.voice_consultation_sessions;
create policy voice_own_all on public.voice_consultation_sessions
  for all using (auth_user = auth.uid()) with check (auth_user = auth.uid());

drop policy if exists voice_admin_read on public.voice_consultation_sessions;
create policy voice_admin_read on public.voice_consultation_sessions
  for select using (public.has_any_role(array['super_admin','hospital_admin']::public.app_role[]));

-- 9-step deterministic doctor assignment engine for a chosen specialization/department.
create or replace function public.auto_assign_doctor(
  p_department uuid,
  p_date date default null,
  p_preferred_time time default null
) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_date date := coalesce(p_date, public.today_ist());
  v_dept_name text;
  v_rec jsonb;
  v_alts jsonb;
  v_next_dates jsonb;
begin
  select name into v_dept_name from public.departments where id = p_department and is_active;
  if v_dept_name is null then
    return jsonb_build_object('matched', false, 'reason', 'Department is not active', 'recommended', null, 'alternatives', '[]'::jsonb, 'next_dates', '[]'::jsonb);
  end if;

  with candidates as (
    select
      d.id as doctor_id,
      d.full_name as doctor_name,
      coalesce(d.specialization, v_dept_name) as specialization,
      d.experience_years,
      coalesce(d.consultation_fee, 0) as consultation_fee,
      d.daily_capacity,
      (select count(*) from public.appointments a
       where a.doctor_id = d.id
         and (a.slot_start at time zone 'Asia/Kolkata')::date = v_date
         and a.status not in ('cancelled','no_show')) as booked_count,
      (select count(*) from public.queue_tokens qt
       where qt.doctor_id = d.id
         and qt.queue_date = v_date
         and qt.status in ('waiting','called','in_consultation')) as queue_waiting,
      (select s.slot_start
       from public.get_available_slots(d.id, v_date) s
       order by
         case when p_preferred_time is not null
              then abs(extract(epoch from ((s.slot_start at time zone 'Asia/Kolkata')::time - p_preferred_time)))
              else 0 end,
         s.slot_start
       limit 1) as best_start,
      (select s.slot_end
       from public.get_available_slots(d.id, v_date) s
       order by
         case when p_preferred_time is not null
              then abs(extract(epoch from ((s.slot_start at time zone 'Asia/Kolkata')::time - p_preferred_time)))
              else 0 end,
         s.slot_start
       limit 1) as best_end
    from public.doctors d
    where d.department_id = p_department and d.is_active
  ),
  available as (
    select *,
      greatest(0, daily_capacity - booked_count) as remaining_capacity
    from candidates
    where best_start is not null and booked_count < daily_capacity
    order by
      case when p_preferred_time is not null
           then abs(extract(epoch from ((best_start at time zone 'Asia/Kolkata')::time - p_preferred_time)))
           else 0 end,
      queue_waiting asc,
      booked_count asc,
      best_start asc
  )
  select
    (select to_jsonb(a) from available a limit 1),
    coalesce((select jsonb_agg(to_jsonb(a)) from (select * from available offset 1 limit 4) a), '[]'::jsonb)
  into v_rec, v_alts;

  if v_rec is null then
    select coalesce(jsonb_agg(to_jsonb(x)), '[]'::jsonb) into v_next_dates
    from (
      select dt::date as date, d.id as doctor_id, d.full_name as doctor_name, min(s.slot_start) as first_slot
      from generate_series(v_date + 1, v_date + 7, interval '1 day') dt
      join public.doctors d on d.department_id = p_department and d.is_active
      cross join lateral public.get_available_slots(d.id, dt::date) s
      group by dt::date, d.id, d.full_name
      order by dt::date, first_slot
      limit 5
    ) x;

    return jsonb_build_object(
      'matched', false,
      'department', v_dept_name,
      'date', v_date,
      'recommended', null,
      'alternatives', '[]'::jsonb,
      'next_dates', v_next_dates
    );
  end if;

  return jsonb_build_object(
    'matched', true,
    'department', v_dept_name,
    'date', v_date,
    'recommended', v_rec,
    'alternatives', v_alts,
    'next_dates', '[]'::jsonb
  );
end $$;

-- Transactional voice-assisted booking confirmation + profile update + notification.
create or replace function public.confirm_voice_booking(
  p_session_id uuid,
  p_doctor uuid,
  p_start timestamptz,
  p_reason text default null,
  p_patient_patch jsonb default null,
  p_issue_today_token boolean default false
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_patient uuid;
  v_appt_id uuid;
  v_appt_code text;
  v_doc_name text;
  v_dept_name text;
  v_tok_id uuid;
  v_tok_num int;
begin
  select id into v_patient from public.patients where user_id = auth.uid();
  if v_patient is null then raise exception 'not_a_patient'; end if;

  if p_patient_patch is not null then
    update public.patients set
      full_name = coalesce(nullif(trim(p_patient_patch->>'full_name'), ''), full_name),
      date_of_birth = coalesce(nullif(p_patient_patch->>'date_of_birth', '')::date, date_of_birth),
      gender = coalesce(nullif(p_patient_patch->>'gender', ''), gender),
      mobile = coalesce(nullif(trim(p_patient_patch->>'mobile'), ''), mobile),
      address = coalesce(nullif(trim(p_patient_patch->>'address'), ''), address),
      emergency_contact_name = coalesce(nullif(trim(p_patient_patch->>'emergency_contact_name'), ''), emergency_contact_name),
      emergency_contact_phone = coalesce(nullif(trim(p_patient_patch->>'emergency_contact_phone'), ''), emergency_contact_phone)
    where id = v_patient;
  end if;

  v_appt_id := public.book_appointment(p_doctor, p_start, p_reason);
  select a.appointment_code, d.full_name, dep.name
    into v_appt_code, v_doc_name, v_dept_name
  from public.appointments a
  join public.doctors d on d.id = a.doctor_id
  join public.departments dep on dep.id = a.department_id
  where a.id = v_appt_id;

  if p_issue_today_token and (p_start at time zone 'Asia/Kolkata')::date = public.today_ist() then
    insert into public.queue_counters(doctor_id, queue_date, last_number)
    values (p_doctor, public.today_ist(), 1)
    on conflict (doctor_id, queue_date) do update set last_number = queue_counters.last_number + 1
    returning last_number into v_tok_num;

    insert into public.queue_tokens(queue_date, doctor_id, department_id, patient_id, appointment_id, token_number, priority, status, sort_time, issued_by)
    select public.today_ist(), a.doctor_id, a.department_id, a.patient_id, a.id, v_tok_num, 0, 'waiting', least(a.slot_start, now()), auth.uid()
    from public.appointments a where a.id = v_appt_id
    returning id into v_tok_id;

    update public.appointments set status = 'checked_in' where id = v_appt_id;
    insert into public.queue_events(token_id, event, actor_id) values (v_tok_id, 'issued', auth.uid());
  end if;

  if p_session_id is not null then
    update public.voice_consultation_sessions
    set status = 'completed', assigned_doctor_id = p_doctor, appointment_id = v_appt_id
    where id = p_session_id and auth_user = auth.uid();
  end if;

  insert into public.notifications(user_id, title, body, link)
  values (
    auth.uid(),
    'Appointment confirmed',
    format('Assigned to %s (%s). Code: %s%s', v_doc_name, v_dept_name, v_appt_code,
           case when v_tok_num is not null then format(' · Token #%s', v_tok_num) else '' end),
    '/portal'
  );

  return jsonb_build_object(
    'appointment_id', v_appt_id,
    'appointment_code', v_appt_code,
    'doctor_name', v_doc_name,
    'department', v_dept_name,
    'token_number', v_tok_num
  );
end $$;
