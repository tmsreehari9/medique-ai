-- 0004: patients and signup trigger
create sequence public.patient_code_seq;
create table public.patients (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references public.profiles(id) on delete set null,
  patient_code text not null unique default ('LC-' || lpad(nextval('public.patient_code_seq')::text, 6, '0')),
  full_name text not null,
  date_of_birth date check (date_of_birth <= current_date),
  gender text check (gender in ('female','male','other','undisclosed')),
  email text,
  mobile text,
  address text,
  emergency_contact_name text,
  emergency_contact_phone text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.patients (full_name);
create index on public.patients (mobile);
create trigger trg_patients_updated before update on public.patients
  for each row execute function public.set_updated_at();
create trigger trg_audit_patients after insert or update or delete on public.patients
  for each row execute function public.audit_row();

create table public.patient_allergies (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patients(id) on delete cascade,
  allergen text not null,
  reaction text,
  recorded_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);
create index on public.patient_allergies (patient_id);

-- On signup: create profile, patient record and the 'patient' role.
-- The role is ALWAYS 'patient'. Staff roles are granted only by an administrator.
-- Client-supplied metadata is used for display fields only, never for roles.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
begin
  insert into public.profiles (id, full_name, email, phone)
  values (new.id, coalesce(m->>'full_name',''), new.email, m->>'mobile');

  insert into public.user_roles (user_id, role) values (new.id, 'patient');

  insert into public.patients (user_id, full_name, email, mobile, gender, date_of_birth, address,
                               emergency_contact_name, emergency_contact_phone)
  values (new.id, coalesce(nullif(m->>'full_name',''), 'New patient'), new.email, m->>'mobile',
          nullif(m->>'gender',''), nullif(m->>'date_of_birth','')::date, m->>'address',
          m->>'emergency_contact_name', m->>'emergency_contact_phone');
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();
