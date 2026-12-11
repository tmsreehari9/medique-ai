-- 0003: departments, doctors, schedules, leave
create table public.departments (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  slug text not null unique,
  description text,
  image_url text,
  consultation_fee numeric(10,2) not null default 0 check (consultation_fee >= 0),
  consultation_hours text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger trg_departments_updated before update on public.departments
  for each row execute function public.set_updated_at();

create sequence public.doctor_code_seq;
create table public.doctors (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references public.profiles(id) on delete set null,
  doctor_code text not null unique default ('DR-' || lpad(nextval('public.doctor_code_seq')::text, 4, '0')),
  department_id uuid not null references public.departments(id),
  full_name text not null,
  qualification text,
  specialization text,
  experience_years smallint check (experience_years >= 0),
  consultation_fee numeric(10,2) check (consultation_fee >= 0),
  biography text,
  photo_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.doctors (department_id) where is_active;
create trigger trg_doctors_updated before update on public.doctors
  for each row execute function public.set_updated_at();

create table public.doctor_schedules (
  id uuid primary key default gen_random_uuid(),
  doctor_id uuid not null references public.doctors(id) on delete cascade,
  weekday smallint not null check (weekday between 0 and 6),   -- 0 = Sunday
  start_time time not null,
  end_time time not null,
  slot_minutes smallint not null default 15 check (slot_minutes between 5 and 120),
  is_active boolean not null default true,
  check (end_time > start_time)
);
create index on public.doctor_schedules (doctor_id, weekday);

create table public.doctor_leaves (
  id uuid primary key default gen_random_uuid(),
  doctor_id uuid not null references public.doctors(id) on delete cascade,
  start_date date not null,
  end_date date not null,
  reason text,
  check (end_date >= start_date)
);
create index on public.doctor_leaves (doctor_id, start_date, end_date);

create trigger trg_audit_departments after insert or update or delete on public.departments
  for each row execute function public.audit_row();
create trigger trg_audit_doctors after insert or update or delete on public.doctors
  for each row execute function public.audit_row();
