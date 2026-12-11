-- 0007: column-level guard. Patients (and reception) may edit demographic fields only;
-- id, user_id, patient_code and email can never be changed through the API.
revoke update on public.patients from authenticated;
grant update (full_name, date_of_birth, gender, mobile, address,
              emergency_contact_name, emergency_contact_phone) on public.patients to authenticated;
