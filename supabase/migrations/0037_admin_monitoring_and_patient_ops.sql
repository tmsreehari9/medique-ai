-- 0037: Admin live monitoring, patient account lifecycle, and appointment override RPCs.

create or replace function public.admin_overview_stats() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare td date := public.today_ist();
begin
  if not public.has_any_role(array['super_admin','hospital_admin']::public.app_role[]) then
    raise exception 'forbidden';
  end if;
  return jsonb_build_object(
    'total_patients', (select count(*) from public.patients),
    'active_patients', (select count(*) from public.patients where account_status = 'active'),
    'total_doctors', (select count(*) from public.doctors),
    'active_doctors', (select count(*) from public.doctors where is_active),
    'total_departments', (select count(*) from public.departments),
    'active_departments', (select count(*) from public.departments where is_active),
    'today_appointments', (select count(*) from public.appointments where (slot_start at time zone 'Asia/Kolkata')::date = td),
    'waiting_tokens', (select count(*) from public.queue_tokens where queue_date = td and status = 'waiting'),
    'ongoing_consultations', (select count(*) from public.queue_tokens where queue_date = td and status in ('called','in_consultation')),
    'completed_consultations', (select count(*) from public.queue_tokens where queue_date = td and status = 'completed'),
    'cancelled_appointments', (select count(*) from public.appointments where (slot_start at time zone 'Asia/Kolkata')::date = td and status = 'cancelled'),
    'active_doctor_sessions', (select count(*) from public.doctor_portal_sessions where ended_at is null and expires_at > now()),
    'avg_wait_minutes', coalesce((
      select round(avg(extract(epoch from called_at - issued_at) / 60)::numeric, 1)
      from public.queue_tokens
      where queue_date = td and called_at is not null
    ), 0)
  );
end $$;

create or replace function public.admin_live_queues()
returns table (
  doctor_id uuid, doctor_name text, department text, is_active boolean,
  has_portal_session boolean, waiting_count int, in_consultation_count int, completed_count int, now_serving int
)
language plpgsql stable security definer set search_path = public as $$
declare td date := public.today_ist();
begin
  if not public.has_any_role(array['super_admin','hospital_admin']::public.app_role[]) then
    raise exception 'forbidden';
  end if;
  return query
  select
    d.id, d.full_name, dep.name, d.is_active,
    exists(select 1 from public.doctor_portal_sessions s where s.doctor_id = d.id and s.ended_at is null and s.expires_at > now()),
    (select count(*)::int from public.queue_tokens qt where qt.doctor_id = d.id and qt.queue_date = td and qt.status = 'waiting'),
    (select count(*)::int from public.queue_tokens qt where qt.doctor_id = d.id and qt.queue_date = td and qt.status in ('called','in_consultation')),
    (select count(*)::int from public.queue_tokens qt where qt.doctor_id = d.id and qt.queue_date = td and qt.status = 'completed'),
    (select qt.token_number from public.queue_tokens qt where qt.doctor_id = d.id and qt.queue_date = td and qt.status in ('called','in_consultation') order by qt.called_at desc limit 1)
  from public.doctors d
  join public.departments dep on dep.id = d.department_id
  order by dep.name, d.full_name;
end $$;

create or replace function public.admin_list_patients()
returns table (
  id uuid, patient_code text, full_name text, email text, mobile text,
  account_status text, created_at timestamptz, last_sign_in_at timestamptz, appointment_count int
)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.has_any_role(array['super_admin','hospital_admin']::public.app_role[]) then
    raise exception 'forbidden';
  end if;
  return query
  select
    p.id, p.patient_code, p.full_name, p.email, p.mobile,
    p.account_status, p.created_at, u.last_sign_in_at,
    (select count(*)::int from public.appointments a where a.patient_id = p.id)
  from public.patients p
  left join auth.users u on u.id = p.user_id
  order by p.created_at desc
  limit 200;
end $$;

create or replace function public.admin_set_patient_status(p_patient uuid, p_status text) returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid;
begin
  if not public.has_any_role(array['super_admin','hospital_admin']::public.app_role[]) then
    raise exception 'forbidden';
  end if;
  if p_status not in ('active', 'deactivated', 'deleted_pending') then
    raise exception 'invalid_status';
  end if;
  update public.patients set
    account_status = p_status,
    deactivated_at = case when p_status = 'active' then null else now() end
  where id = p_patient
  returning user_id into uid;
  if uid is not null then
    update public.profiles set is_active = (p_status = 'active') where id = uid;
  end if;
  insert into public.audit_logs(actor_id, action, table_name, record_id, new_data)
  values (auth.uid(), 'admin_patient_status', 'patients', p_patient::text, jsonb_build_object('account_status', p_status));
end $$;

create or replace function public.admin_list_appointments()
returns table (
  id uuid, appointment_code text, slot_start timestamptz, status text, reason text,
  patient_name text, patient_code text, doctor_id uuid, doctor_name text, department_name text
)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.has_any_role(array['super_admin','hospital_admin']::public.app_role[]) then
    raise exception 'forbidden';
  end if;
  return query
  select
    a.id, a.appointment_code, a.slot_start, a.status::text, a.reason,
    p.full_name, p.patient_code, d.id, d.full_name, dep.name
  from public.appointments a
  join public.patients p on p.id = a.patient_id
  join public.doctors d on d.id = a.doctor_id
  join public.departments dep on dep.id = a.department_id
  order by a.slot_start desc
  limit 100;
end $$;

create or replace function public.admin_override_appointment(
  p_appointment uuid,
  p_doctor uuid default null,
  p_status public.appointment_status default null,
  p_note text default null
) returns void
language plpgsql security definer set search_path = public as $$
declare v_dept uuid; v_pat_user uuid; v_code text;
begin
  if not public.has_any_role(array['super_admin','hospital_admin']::public.app_role[]) then
    raise exception 'forbidden';
  end if;
  if p_doctor is not null then
    select department_id into v_dept from public.doctors where id = p_doctor and is_active;
    if v_dept is null then raise exception 'doctor_unavailable'; end if;
  end if;
  update public.appointments set
    doctor_id = coalesce(p_doctor, doctor_id),
    department_id = coalesce(v_dept, department_id),
    status = coalesce(p_status, status)
  where id = p_appointment
  returning appointment_code into v_code;
  if not found then raise exception 'appointment_not_found'; end if;

  select p.user_id into v_pat_user from public.appointments a join public.patients p on p.id = a.patient_id where a.id = p_appointment;
  if v_pat_user is not null then
    insert into public.notifications(user_id, title, body, link)
    values (v_pat_user, 'Appointment updated', format('Appointment %s updated by administration%s', v_code, case when p_note is not null then ': ' || p_note else '.' end), '/portal');
  end if;

  insert into public.audit_logs(actor_id, action, table_name, record_id, new_data)
  values (auth.uid(), 'admin_override_appointment', 'appointments', p_appointment::text,
          jsonb_build_object('doctor_id', p_doctor, 'status', p_status, 'note', p_note));
end $$;
