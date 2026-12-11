-- 0008: a doctor cannot have two overlapping active schedule blocks on the same weekday.
alter table public.doctor_schedules add constraint no_schedule_overlap exclude using gist (
  doctor_id with =, weekday with =,
  tsrange((date '2000-01-01' + start_time), (date '2000-01-01' + end_time)) with &&
) where (is_active);
