-- 0001: extensions and enums
create extension if not exists pgcrypto;
create extension if not exists btree_gist;

create type public.app_role as enum (
  'super_admin','hospital_admin','doctor','nurse','receptionist','pharmacist',
  'lab_technician','radiology_technician','accountant','hr_manager',
  'ward_manager','inventory_manager','patient'
);

create type public.appointment_status as enum (
  'booked','confirmed','checked_in','in_consultation','completed','cancelled','no_show'
);

create or replace function public.set_updated_at() returns trigger
language plpgsql as $$ begin new.updated_at = now(); return new; end $$;
