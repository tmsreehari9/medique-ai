alter table public.appointments add column if not exists reminded_at timestamptz;

-- In-app reminder for appointments starting within 24 hours; each appointment is reminded once.
create function public.send_appointment_reminders() returns int
language plpgsql security definer set search_path=public as $$
declare a record; n int:=0;
begin
 for a in select id,patient_id,appointment_code,slot_start from appointments
  where reminded_at is null and status in('booked','confirmed') and slot_start>now() and slot_start<=now()+interval '24 hours' for update skip locked loop
  perform notify_patient(a.patient_id,'Appointment reminder','Appointment '||a.appointment_code||' is at '||to_char(a.slot_start at time zone 'Asia/Kolkata','DD Mon HH24:MI')||'.');
  update appointments set reminded_at=now() where id=a.id; n:=n+1;
 end loop;
 return n;
end $$;
revoke all on function public.send_appointment_reminders() from public, anon, authenticated;

-- Hourly schedule, only if the pg_cron extension is enabled (Database > Extensions).
do $$ begin
 if exists(select 1 from pg_extension where extname='pg_cron') then
  perform cron.schedule('appointment-reminders','0 * * * *','select public.send_appointment_reminders()');
 else raise notice 'pg_cron is not enabled: enable it, then run the cron.schedule line in this migration.'; end if;
end $$;
