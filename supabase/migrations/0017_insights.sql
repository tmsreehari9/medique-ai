-- Explainable statistics only. Informational: never diagnoses, triages or overrides a clinician.
create function public.peak_hours(p_doctor uuid default null) returns jsonb
language plpgsql stable security definer set search_path=public as $$
declare total int; r jsonb;
begin
 if not has_any_role(array['super_admin','receptionist','doctor','hospital_admin']::app_role[]) then raise exception 'Not allowed'; end if;
 select count(*) into total from appointments where slot_start>now()-interval '90 days' and status<>'cancelled' and (p_doctor is null or doctor_id=p_doctor);
 if total<20 then return jsonb_build_object('enough_data',false,'appointments_used',total); end if;
 select jsonb_agg(jsonb_build_object('hour',h,'count',n) order by h) into r from (
  select extract(hour from slot_start at time zone 'Asia/Kolkata')::int h,count(*) n from appointments
  where slot_start>now()-interval '90 days' and status<>'cancelled' and (p_doctor is null or doctor_id=p_doctor) group by 1) x;
 return jsonb_build_object('enough_data',true,'appointments_used',total,'hours',r);
end $$;

create function public.no_show_risk(p_patient_code text) returns jsonb
language plpgsql stable security definer set search_path=public as $$
declare pid uuid; done int; missed int;
begin
 if not has_any_role(array['super_admin','receptionist']::app_role[]) then raise exception 'Not allowed'; end if;
 select id into pid from patients where patient_code=p_patient_code;
 if pid is null then raise exception 'Patient not found'; end if;
 select count(*) filter (where status in('completed','no_show')), count(*) filter (where status='no_show')
  into done,missed from appointments where patient_id=pid and slot_start<now();
 if done<5 then return jsonb_build_object('enough_data',false,'past_appointments',done); end if;
 return jsonb_build_object('enough_data',true,'past_appointments',done,'no_shows',missed,
  'risk',case when missed::numeric/done>=0.4 then 'high' when missed::numeric/done>=0.2 then 'medium' else 'low' end);
end $$;
