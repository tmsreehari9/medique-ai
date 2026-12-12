-- Run in the Supabase SQL editor on a TEST project. Each block should raise the quoted error.
-- 1. Stock cannot go negative:  select public.move_stock('<medicine uuid>', 999999);  -> 'Not enough unexpired stock'
-- 2. Bed cannot be double-booked: admit two patients to one bed -> 'Bed is occupied or patient is already admitted'
-- 3. Overpayment is blocked: select public.record_payment('<invoice uuid>', 999999, 'cash'); -> 'Payment exceeds balance'
-- 4. As a patient, select * from consultations where patient_id is not theirs -> 0 rows.
-- Quick sanity counts (should all succeed):
select count(*) as tables from information_schema.tables where table_schema='public';
select count(*) as rls_off from pg_tables where schemaname='public' and not rowsecurity;
-- Function presence checks (each should return true):
select count(*)=3 as dispensing_functions_ok from pg_proc where proname in('dispense_rx','move_stock','pharmacy_queue');
select count(*)>=1 as radiologist_role_ok from pg_enum where enumlabel='radiologist';
