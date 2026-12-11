-- 0006: Row Level Security. Default deny; policies grant the minimum needed.
alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.role_permissions enable row level security;
alter table public.system_settings enable row level security;
alter table public.audit_logs enable row level security;
alter table public.departments enable row level security;
alter table public.doctors enable row level security;
alter table public.doctor_schedules enable row level security;
alter table public.doctor_leaves enable row level security;
alter table public.patients enable row level security;
alter table public.patient_allergies enable row level security;
alter table public.appointments enable row level security;
alter table public.appointment_status_history enable row level security;

-- profiles
create policy profiles_self_read on public.profiles for select using (id = auth.uid());
create policy profiles_staff_read on public.profiles for select
  using (public.has_any_role(array['super_admin','hospital_admin','receptionist','hr_manager']::public.app_role[]));
create policy profiles_self_update on public.profiles for update
  using (id = auth.uid()) with check (id = auth.uid());

-- roles: users read their own; only super_admin manages
create policy roles_self_read on public.user_roles for select using (user_id = auth.uid());
create policy roles_admin_all on public.user_roles for all
  using (public.has_role('super_admin')) with check (public.has_role('super_admin'));
create policy perms_read on public.role_permissions for select using (auth.uid() is not null);
create policy perms_admin on public.role_permissions for all
  using (public.has_role('super_admin')) with check (public.has_role('super_admin'));

-- settings: public ones readable by anyone, writable by admins
create policy settings_public_read on public.system_settings for select using (is_public);
create policy settings_admin_all on public.system_settings for all
  using (public.has_any_role(array['super_admin','hospital_admin']::public.app_role[]))
  with check (public.has_any_role(array['super_admin','hospital_admin']::public.app_role[]));

-- audit logs: super_admin read only; written by triggers
create policy audit_read on public.audit_logs for select using (public.has_role('super_admin'));

-- departments / doctors: active ones are public, admins manage
create policy dept_public_read on public.departments for select using (is_active);
create policy dept_admin_all on public.departments for all
  using (public.has_any_role(array['super_admin','hospital_admin']::public.app_role[]))
  with check (public.has_any_role(array['super_admin','hospital_admin']::public.app_role[]));
create policy doc_public_read on public.doctors for select using (is_active);
create policy doc_admin_all on public.doctors for all
  using (public.has_any_role(array['super_admin','hospital_admin']::public.app_role[]))
  with check (public.has_any_role(array['super_admin','hospital_admin']::public.app_role[]));
create policy sched_public_read on public.doctor_schedules for select using (is_active);
create policy sched_admin_all on public.doctor_schedules for all
  using (public.has_any_role(array['super_admin','hospital_admin']::public.app_role[]))
  with check (public.has_any_role(array['super_admin','hospital_admin']::public.app_role[]));
create policy leave_admin_all on public.doctor_leaves for all
  using (public.has_any_role(array['super_admin','hospital_admin']::public.app_role[]))
  with check (public.has_any_role(array['super_admin','hospital_admin']::public.app_role[]));

-- patients: own record, or authorised staff
create policy patients_self_read on public.patients for select using (user_id = auth.uid());
create policy patients_self_update on public.patients for update
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy patients_staff_read on public.patients for select
  using (public.has_any_role(array['super_admin','hospital_admin','receptionist','doctor','nurse']::public.app_role[]));
create policy patients_reception_write on public.patients for all
  using (public.has_any_role(array['super_admin','hospital_admin','receptionist']::public.app_role[]))
  with check (public.has_any_role(array['super_admin','hospital_admin','receptionist']::public.app_role[]));

create policy allergies_self_read on public.patient_allergies for select
  using (exists (select 1 from public.patients p where p.id = patient_id and p.user_id = auth.uid()));
create policy allergies_clinical on public.patient_allergies for all
  using (public.has_any_role(array['doctor','nurse']::public.app_role[]))
  with check (public.has_any_role(array['doctor','nurse']::public.app_role[]));

-- appointments: no direct writes by patients; they use book_/cancel_ functions
create policy appt_patient_read on public.appointments for select
  using (exists (select 1 from public.patients p where p.id = patient_id and p.user_id = auth.uid()));
create policy appt_doctor_read on public.appointments for select
  using (exists (select 1 from public.doctors d where d.id = doctor_id and d.user_id = auth.uid()));
create policy appt_staff_all on public.appointments for all
  using (public.has_any_role(array['super_admin','hospital_admin','receptionist']::public.app_role[]))
  with check (public.has_any_role(array['super_admin','hospital_admin','receptionist']::public.app_role[]));
create policy appt_hist_read on public.appointment_status_history for select
  using (exists (select 1 from public.appointments a where a.id = appointment_id));

-- Prevent privilege escalation through profile/patient self-updates
revoke update on public.profiles from authenticated;
grant update (full_name, phone, avatar_url) on public.profiles to authenticated;
