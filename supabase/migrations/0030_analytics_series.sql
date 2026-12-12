-- Live database figures only; super admin only.
create function public.analytics_series(p_from date,p_to date) returns jsonb
language plpgsql stable security definer set search_path=public as $$
begin
 if not has_role('super_admin') then raise exception 'Not allowed'; end if;
 return jsonb_build_object(
  'daily_appointments',coalesce((select jsonb_agg(jsonb_build_object('day',d,'count',n) order by d) from (
    select (slot_start at time zone 'Asia/Kolkata')::date d,count(*) n from appointments
    where (slot_start at time zone 'Asia/Kolkata')::date between p_from and p_to and status<>'cancelled' group by 1) x),'[]'),
  'doctor_utilisation',coalesce((select jsonb_agg(jsonb_build_object('doctor',name,'total',total,'completed',done) order by total desc) from (
    select d.full_name name,count(*) total,count(*) filter (where a.status='completed') done from appointments a join doctors d on d.id=a.doctor_id
    where (a.slot_start at time zone 'Asia/Kolkata')::date between p_from and p_to and a.status<>'cancelled' group by d.full_name) x),'[]'),
  'avg_wait_minutes',coalesce((select jsonb_agg(jsonb_build_object('day',d,'minutes',m) order by d) from (
    select queue_date d,round(avg(extract(epoch from called_at-issued_at))/60)::int m from queue_tokens
    where called_at is not null and queue_date between p_from and p_to group by 1) x),'[]'));
end $$;
