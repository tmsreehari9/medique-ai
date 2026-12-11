-- 0010: clinical core. Writes go only through save_consultation(); finalised records are immutable.
create table public.consultations (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patients(id),
  doctor_id uuid not null references public.doctors(id),
  appointment_id uuid references public.appointments(id),
  token_id uuid unique references public.queue_tokens(id),
  status text not null default 'draft' check (status in ('draft','final')),
  chief_complaint text, history text, examination text, treatment_plan text, advice text,
  follow_up_date date,
  finalized_at timestamptz, finalized_by uuid references public.profiles(id),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  check (status = 'draft' or (finalized_at is not null and coalesce(btrim(chief_complaint), '') <> ''))
);
create index on public.consultations (patient_id, finalized_at desc);
create index on public.consultations (doctor_id, created_at desc);
create trigger trg_consultations_updated before update on public.consultations for each row execute function public.set_updated_at();

create table public.diagnoses (
  id uuid primary key default gen_random_uuid(),
  consultation_id uuid not null references public.consultations(id) on delete cascade,
  description text not null check (btrim(description) <> ''),
  icd_code text, position smallint not null default 0
);
create index on public.diagnoses (consultation_id);

create table public.vital_observations (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patients(id),
  consultation_id uuid references public.consultations(id) on delete cascade,
  recorded_by uuid references public.profiles(id),
  recorded_at timestamptz not null default now(),
  temperature_c numeric(4,1) check (temperature_c between 30 and 45),
  pulse_bpm smallint check (pulse_bpm between 20 and 260),
  resp_rate smallint check (resp_rate between 4 and 80),
  systolic smallint check (systolic between 40 and 300),
  diastolic smallint check (diastolic between 20 and 200),
  spo2 smallint check (spo2 between 40 and 100),
  weight_kg numeric(5,1) check (weight_kg between 0.3 and 400),
  height_cm numeric(4,1) check (height_cm between 20 and 260)
);
create index on public.vital_observations (patient_id, recorded_at desc);

create table public.prescriptions (
  id uuid primary key default gen_random_uuid(),
  consultation_id uuid not null unique references public.consultations(id) on delete cascade,
  created_at timestamptz not null default now()
);
create table public.prescription_items (
  id uuid primary key default gen_random_uuid(),
  prescription_id uuid not null references public.prescriptions(id) on delete cascade,
  medicine_name text not null check (btrim(medicine_name) <> ''),
  dose text not null, frequency text not null,
  duration_days smallint check (duration_days between 1 and 730),
  instructions text, position smallint not null default 0
);
create index on public.prescription_items (prescription_id);

create table public.record_access_logs (
  id bigint generated always as identity primary key,
  user_id uuid, patient_id uuid, action text not null, created_at timestamptz not null default now()
);
create index on public.record_access_logs (patient_id, created_at desc);

-- Immutability: nothing under a finalised consultation can change.
create or replace function public.guard_final_consultation() returns trigger language plpgsql as $$
begin
  if old.status = 'final' then raise exception 'record_final'; end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;
create trigger trg_consultation_final before update or delete on public.consultations for each row execute function public.guard_final_consultation();

create or replace function public.guard_final_child() returns trigger language plpgsql as $$
declare cid uuid; st text;
begin
  cid := coalesce(case when tg_op = 'DELETE' then old.consultation_id else new.consultation_id end, null);
  if cid is not null then select status into st from public.consultations where id = cid; if st = 'final' then raise exception 'record_final'; end if; end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;
create trigger trg_diag_final before insert or update or delete on public.diagnoses for each row execute function public.guard_final_child();
create trigger trg_vital_final before insert or update or delete on public.vital_observations for each row execute function public.guard_final_child();
create trigger trg_rx_final before insert or update or delete on public.prescriptions for each row execute function public.guard_final_child();

create or replace function public.guard_final_item() returns trigger language plpgsql as $$
declare st text; pid uuid := case when tg_op = 'DELETE' then old.prescription_id else new.prescription_id end;
begin
  select c.status into st from public.prescriptions p join public.consultations c on c.id = p.consultation_id where p.id = pid;
  if st = 'final' then raise exception 'record_final'; end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;
create trigger trg_item_final before insert or update or delete on public.prescription_items for each row execute function public.guard_final_item();

-- Audit metadata only (no clinical text is copied into audit_logs).
create or replace function public.audit_consultation() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.audit_logs (actor_id, action, table_name, record_id, new_data)
  values (auth.uid(), tg_op, 'consultations', new.id::text, jsonb_build_object('status', new.status, 'patient_id', new.patient_id, 'doctor_id', new.doctor_id));
  return new;
end $$;
create trigger trg_audit_consultations after insert or update on public.consultations for each row execute function public.audit_consultation();

create or replace function public.owns_patient(p uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.patients where id = p and user_id = auth.uid()) $$;

alter table public.consultations enable row level security;
alter table public.diagnoses enable row level security;
alter table public.vital_observations enable row level security;
alter table public.prescriptions enable row level security;
alter table public.prescription_items enable row level security;
alter table public.record_access_logs enable row level security;

-- Read access. No insert/update/delete policies exist: writes happen only inside save_consultation().
create policy cons_patient_read on public.consultations for select using (status = 'final' and public.owns_patient(patient_id));
create policy cons_author_read on public.consultations for select
  using (exists (select 1 from public.doctors d where d.id = doctor_id and d.user_id = auth.uid()));
create policy cons_clinician_final_read on public.consultations for select using (status = 'final' and public.has_any_role(array['doctor','nurse']::public.app_role[]));

create policy diag_read on public.diagnoses for select using (exists (select 1 from public.consultations c where c.id = consultation_id));
create policy rx_read on public.prescriptions for select using (exists (select 1 from public.consultations c where c.id = consultation_id));
create policy rxi_read on public.prescription_items for select using (exists (select 1 from public.prescriptions p where p.id = prescription_id));
create policy vitals_read on public.vital_observations for select
  using ((consultation_id is not null and exists (select 1 from public.consultations c where c.id = consultation_id))
      or (consultation_id is null and (public.owns_patient(patient_id) or public.has_any_role(array['doctor','nurse']::public.app_role[]))));
create policy access_log_admin on public.record_access_logs for select using (public.has_role('super_admin'));

create or replace function public.consultation_doctor(p_token uuid) returns public.queue_tokens
language plpgsql stable security definer set search_path = public as $$
declare t public.queue_tokens;
begin
  select * into t from public.queue_tokens where id = p_token;
  if not found then raise exception 'token_not_found'; end if;
  if not public.has_role('doctor') or not exists (select 1 from public.doctors d where d.id = t.doctor_id and d.user_id = auth.uid())
    then raise exception 'forbidden'; end if;
  return t;
end $$;

create or replace function public.get_consultation_context(p_token uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare t public.queue_tokens; c public.consultations;
begin
  t := public.consultation_doctor(p_token);
  insert into public.record_access_logs (user_id, patient_id, action) values (auth.uid(), t.patient_id, 'open_consultation');
  select * into c from public.consultations where token_id = p_token;
  return jsonb_build_object(
    'token', jsonb_build_object('id', t.id, 'status', t.status, 'token_number', t.token_number),
    'patient', (select jsonb_build_object('id', p.id, 'patient_code', p.patient_code, 'full_name', p.full_name, 'date_of_birth', p.date_of_birth, 'gender', p.gender) from public.patients p where p.id = t.patient_id),
    'allergies', coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'allergen', a.allergen, 'reaction', a.reaction)) from public.patient_allergies a where a.patient_id = t.patient_id), '[]'::jsonb),
    'previous', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'date', x.finalized_at, 'doctor', x.doctor_name, 'complaint', x.chief_complaint,
        'diagnoses', (select coalesce(jsonb_agg(di.description order by di.position), '[]'::jsonb) from public.diagnoses di where di.consultation_id = x.id)) order by x.finalized_at desc)
      from (select k.id, k.finalized_at, k.chief_complaint, dd.full_name as doctor_name from public.consultations k join public.doctors dd on dd.id = k.doctor_id
            where k.patient_id = t.patient_id and k.status = 'final' order by k.finalized_at desc limit 5) x), '[]'::jsonb),
    'consultation', case when c.id is null then null else to_jsonb(c) end,
    'diagnoses', coalesce((select jsonb_agg(jsonb_build_object('description', d.description, 'icd_code', d.icd_code) order by d.position) from public.diagnoses d where d.consultation_id = c.id), '[]'::jsonb),
    'vitals', (select to_jsonb(v) from public.vital_observations v where v.consultation_id = c.id order by v.recorded_at desc limit 1),
    'items', coalesce((select jsonb_agg(jsonb_build_object('medicine_name', i.medicine_name, 'dose', i.dose, 'frequency', i.frequency, 'duration_days', i.duration_days, 'instructions', i.instructions) order by i.position)
        from public.prescriptions rx join public.prescription_items i on i.prescription_id = rx.id where rx.consultation_id = c.id), '[]'::jsonb)
  );
end $$;

create or replace function public.save_consultation(p_token uuid, p_data jsonb, p_diagnoses jsonb, p_vitals jsonb, p_items jsonb, p_finalize boolean default false)
returns uuid language plpgsql security definer set search_path = public as $$
declare t public.queue_tokens; c public.consultations; v_id uuid; v_rx uuid; e jsonb; n int := 0;
begin
  t := public.consultation_doctor(p_token);
  if t.status in ('waiting','cancelled','skipped') then raise exception 'token_not_called'; end if;
  select * into c from public.consultations where token_id = p_token for update;
  if found and c.status = 'final' then raise exception 'record_final'; end if;

  if not found then
    insert into public.consultations (patient_id, doctor_id, appointment_id, token_id) values (t.patient_id, t.doctor_id, t.appointment_id, p_token) returning id into v_id;
  else v_id := c.id; end if;

  update public.consultations set
    chief_complaint = nullif(btrim(p_data->>'chief_complaint'), ''), history = nullif(btrim(p_data->>'history'), ''),
    examination = nullif(btrim(p_data->>'examination'), ''), treatment_plan = nullif(btrim(p_data->>'treatment_plan'), ''),
    advice = nullif(btrim(p_data->>'advice'), ''), follow_up_date = nullif(p_data->>'follow_up_date', '')::date
  where id = v_id;

  delete from public.diagnoses where consultation_id = v_id;
  for e in select * from jsonb_array_elements(coalesce(p_diagnoses, '[]'::jsonb)) loop
    if btrim(coalesce(e->>'description', '')) <> '' then
      insert into public.diagnoses (consultation_id, description, icd_code, position) values (v_id, btrim(e->>'description'), nullif(btrim(e->>'icd_code'), ''), n); n := n + 1;
    end if;
  end loop;

  delete from public.vital_observations where consultation_id = v_id;
  if p_vitals is not null and jsonb_typeof(p_vitals) = 'object' and exists (select 1 from jsonb_each_text(p_vitals) where btrim(value) <> '') then
    insert into public.vital_observations (patient_id, consultation_id, recorded_by, temperature_c, pulse_bpm, resp_rate, systolic, diastolic, spo2, weight_kg, height_cm)
    values (t.patient_id, v_id, auth.uid(), nullif(p_vitals->>'temperature_c','')::numeric, nullif(p_vitals->>'pulse_bpm','')::smallint, nullif(p_vitals->>'resp_rate','')::smallint,
            nullif(p_vitals->>'systolic','')::smallint, nullif(p_vitals->>'diastolic','')::smallint, nullif(p_vitals->>'spo2','')::smallint,
            nullif(p_vitals->>'weight_kg','')::numeric, nullif(p_vitals->>'height_cm','')::numeric);
  end if;

  delete from public.prescriptions where consultation_id = v_id;
  if jsonb_typeof(coalesce(p_items, '[]'::jsonb)) = 'array' and jsonb_array_length(coalesce(p_items, '[]'::jsonb)) > 0 then
    insert into public.prescriptions (consultation_id) values (v_id) returning id into v_rx; n := 0;
    for e in select * from jsonb_array_elements(p_items) loop
      insert into public.prescription_items (prescription_id, medicine_name, dose, frequency, duration_days, instructions, position)
      values (v_rx, btrim(e->>'medicine_name'), btrim(e->>'dose'), btrim(e->>'frequency'), nullif(e->>'duration_days','')::smallint, nullif(btrim(e->>'instructions'), ''), n); n := n + 1;
    end loop;
  end if;

  if p_finalize then
    if coalesce(btrim((select chief_complaint from public.consultations where id = v_id)), '') = '' then raise exception 'complaint_required'; end if;
    if not exists (select 1 from public.diagnoses where consultation_id = v_id) then raise exception 'diagnosis_required'; end if;
    update public.consultations set status = 'final', finalized_at = now(), finalized_by = auth.uid() where id = v_id;
  end if;
  return v_id;
end $$;

revoke all on function public.get_consultation_context(uuid) from public, anon;
revoke all on function public.save_consultation(uuid, jsonb, jsonb, jsonb, jsonb, boolean) from public, anon;
grant execute on function public.get_consultation_context(uuid) to authenticated;
grant execute on function public.save_consultation(uuid, jsonb, jsonb, jsonb, jsonb, boolean) to authenticated;
revoke all on function public.consultation_doctor(uuid) from public, anon, authenticated;
