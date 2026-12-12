create table public.wards(id uuid primary key default gen_random_uuid(), name text not null unique,
 category text not null check(category in('general','private','icu','emergency')));
create table public.beds(id uuid primary key default gen_random_uuid(),
 ward_id uuid not null references public.wards(id), label text not null, unique(ward_id,label));
create table public.admissions(id uuid primary key default gen_random_uuid(),
 patient_id uuid not null references public.patients(id), bed_id uuid not null references public.beds(id),
 admitted_by uuid default auth.uid(), admitted_at timestamptz not null default now(),
 discharged_at timestamptz, discharge_summary text);
-- one active admission per bed and per patient: duplicate allocation is impossible
create unique index one_active_per_bed on public.admissions(bed_id) where discharged_at is null;
create unique index one_active_per_patient on public.admissions(patient_id) where discharged_at is null;
create table public.bed_allocations(id uuid primary key default gen_random_uuid(),
 admission_id uuid not null references public.admissions(id), from_bed uuid, to_bed uuid not null,
 at timestamptz not null default now());
alter table public.wards enable row level security;
alter table public.beds enable row level security;
alter table public.admissions enable row level security;
alter table public.bed_allocations enable row level security;
create policy r on public.wards for select using(auth.uid() is not null);
create policy r on public.beds for select using(auth.uid() is not null);
create policy w on public.wards for all using(public.has_role('super_admin'));
create policy w on public.beds for all using(public.has_role('super_admin'));
create policy staff on public.admissions for select using(public.has_any_role(array['doctor','nurse','receptionist','super_admin']::public.app_role[]));
create policy own on public.admissions for select using(patient_id in(select id from public.patients where user_id=auth.uid()));
create policy staff on public.bed_allocations for select using(public.has_any_role(array['doctor','nurse','super_admin']::public.app_role[]));

create function public.admission_step(p_action text,p_patient_code text default null,p_bed uuid default null,p_admission uuid default null,p_summary text default null)
returns void language plpgsql security definer set search_path=public as $$
declare a admissions%rowtype; pid uuid;
begin
 if not has_any_role(array['doctor','nurse','receptionist','super_admin']::app_role[]) then raise exception 'Not allowed'; end if;
 if p_action='admit' then
  select id into pid from patients where patient_code=p_patient_code;
  if pid is null then raise exception 'Patient not found'; end if;
  begin
   insert into admissions(patient_id,bed_id) values(pid,p_bed) returning * into a;
  exception when unique_violation then raise exception 'Bed is occupied or patient is already admitted'; end;
  insert into bed_allocations(admission_id,to_bed) values(a.id,p_bed);
 elsif p_action='transfer' then
  select * into a from admissions where id=p_admission and discharged_at is null for update;
  if not found then raise exception 'No active admission'; end if;
  begin update admissions set bed_id=p_bed where id=a.id;
  exception when unique_violation then raise exception 'Bed is occupied'; end;
  insert into bed_allocations(admission_id,from_bed,to_bed) values(a.id,a.bed_id,p_bed);
 elsif p_action='discharge' then
  if not has_any_role(array['doctor','super_admin']::app_role[]) then raise exception 'Only a doctor can discharge'; end if;
  if coalesce(trim(p_summary),'')='' then raise exception 'Discharge summary is required'; end if;
  update admissions set discharged_at=now(),discharge_summary=p_summary where id=p_admission and discharged_at is null;
  if not found then raise exception 'No active admission'; end if;
 else raise exception 'Unknown action'; end if;
end $$;
