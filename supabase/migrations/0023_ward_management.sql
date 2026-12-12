drop policy w on public.wards;
drop policy w on public.beds;
create policy w_ins on public.wards for insert with check(public.has_any_role(array['ward_manager','hospital_admin','super_admin']::public.app_role[]));
create policy w_ins on public.beds for insert with check(public.has_any_role(array['ward_manager','hospital_admin','super_admin']::public.app_role[]));
-- A bed with admission history cannot be removed, so records stay intact.
create policy w_del on public.beds for delete using(public.has_any_role(array['ward_manager','hospital_admin','super_admin']::public.app_role[])
 and not exists(select 1 from public.admissions a where a.bed_id=beds.id));
