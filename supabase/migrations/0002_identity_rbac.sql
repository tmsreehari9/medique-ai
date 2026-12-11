-- 0002: profiles, roles, permissions, settings, audit log
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  email text,
  phone text,
  avatar_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger trg_profiles_updated before update on public.profiles
  for each row execute function public.set_updated_at();

create table public.user_roles (
  user_id uuid not null references public.profiles(id) on delete cascade,
  role public.app_role not null,
  granted_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  primary key (user_id, role)
);
create index on public.user_roles (role);

create table public.role_permissions (
  role public.app_role not null,
  permission text not null,
  primary key (role, permission)
);

create table public.system_settings (
  key text primary key,
  value text,
  description text,
  is_public boolean not null default false,
  updated_at timestamptz not null default now()
);
create trigger trg_settings_updated before update on public.system_settings
  for each row execute function public.set_updated_at();

create table public.audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid,
  action text not null,
  table_name text not null,
  record_id text,
  old_data jsonb,
  new_data jsonb,
  created_at timestamptz not null default now()
);
create index on public.audit_logs (table_name, created_at desc);

-- Role helpers (SECURITY DEFINER so RLS policies can call them without recursion)
create or replace function public.has_role(r public.app_role) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = auth.uid() and role = r)
$$;

create or replace function public.has_any_role(roles public.app_role[]) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = auth.uid() and role = any(roles))
$$;

create or replace function public.audit_row() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.audit_logs(actor_id, action, table_name, record_id, old_data, new_data)
  values (auth.uid(), tg_op, tg_table_name,
          coalesce((case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end)->>'id',''),
          case when tg_op in ('UPDATE','DELETE') then to_jsonb(old) end,
          case when tg_op in ('INSERT','UPDATE') then to_jsonb(new) end);
  return coalesce(new, old);
end $$;

insert into public.system_settings (key, value, description, is_public) values
 ('hospital_name','Lifecare Multispeciality Hospital','Display name',true),
 ('hospital_tagline','Advanced Healthcare. Smarter Patient Care.','Tagline',true),
 ('hospital_address','Kaduthuruthy, Kottayam, Kerala, India','Address',true),
 ('hospital_phone',null,'Main phone (set by administrator)',true),
 ('emergency_phone',null,'Emergency number (set by administrator)',true),
 ('hospital_email',null,'Public email (set by administrator)',true),
 ('opening_hours',null,'Operating hours (set by administrator)',true),
 ('demo_mode','true','Shows a demonstration-data banner',true)
on conflict do nothing;
