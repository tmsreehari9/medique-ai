-- Anonymous crowd counts by hour for one doctor (no patient data), so patients can pick quieter times.
create function public.quiet_hours(p_doctor uuid) returns jsonb
language plpgsql stable security definer set search_path=public as $$
declare total int; r jsonb;
begin
 if auth.uid() is null then raise exception 'Sign in required'; end if;
 select count(*) into total from appointments where doctor_id=p_doctor and slot_start>now()-interval '90 days' and status<>'cancelled';
 if total<20 then return jsonb_build_object('enough_data',false); end if;
 select jsonb_object_agg(h::text,n) into r from (
  select extract(hour from slot_start at time zone 'Asia/Kolkata')::int h,count(*) n from appointments
  where doctor_id=p_doctor and slot_start>now()-interval '90 days' and status<>'cancelled' group by 1) x;
 return jsonb_build_object('enough_data',true,'hours',r);
end $$;
