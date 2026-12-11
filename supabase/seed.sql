-- DEMONSTRATION DATA ONLY. All names are fictional. No real doctors, patients or credentials.
insert into public.departments (name, slug, description, consultation_fee) values
 ('General Medicine','general-medicine','Diagnosis and treatment of adult medical conditions.',300),
 ('General Surgery','general-surgery','Surgical assessment and operative care.',400),
 ('Cardiology','cardiology','Heart and circulatory care.',600),
 ('Neurology','neurology','Brain, spine and nervous system care.',600),
 ('Orthopaedics','orthopaedics','Bones, joints and sports injuries.',500),
 ('Paediatrics','paediatrics','Healthcare for infants, children and adolescents.',350),
 ('Gynaecology','gynaecology','Women''s reproductive health.',500),
 ('Obstetrics','obstetrics','Pregnancy, childbirth and postnatal care.',500),
 ('Dermatology','dermatology','Skin, hair and nail conditions.',400),
 ('Ophthalmology','ophthalmology','Eye examination and treatment.',400),
 ('ENT','ent','Ear, nose and throat care.',400),
 ('Dentistry','dentistry','Dental examination and treatment.',300),
 ('Psychiatry','psychiatry','Mental health assessment and care.',600),
 ('Pulmonology','pulmonology','Lung and respiratory care.',500),
 ('Nephrology','nephrology','Kidney care.',600),
 ('Urology','urology','Urinary tract and male reproductive health.',500),
 ('Gastroenterology','gastroenterology','Digestive system care.',550),
 ('Oncology','oncology','Cancer assessment and treatment planning.',700),
 ('Endocrinology','endocrinology','Diabetes, thyroid and hormonal care.',550),
 ('Physiotherapy','physiotherapy','Rehabilitation and movement therapy.',300),
 ('Radiology','radiology','Imaging services.',0),
 ('Emergency Medicine','emergency-medicine','Urgent and emergency care.',0),
 ('Anaesthesiology','anaesthesiology','Pre-operative assessment and pain care.',0),
 ('Pathology','pathology','Laboratory diagnostics.',0)
on conflict (slug) do nothing;

-- One fictional doctor with a Mon-Fri 09:00-13:00 schedule so booking can be tested
with d as (select id from public.departments where slug='general-medicine'),
ins as (
  insert into public.doctors (department_id, full_name, qualification, specialization, experience_years, biography)
  select id, 'Dr. Demo Physician (fictional)', 'MBBS, MD (demo)', 'General Medicine', 10,
         'Fictional demonstration profile.' from d
  where not exists (select 1 from public.doctors where full_name like 'Dr. Demo Physician%')
  returning id)
insert into public.doctor_schedules (doctor_id, weekday, start_time, end_time, slot_minutes)
select ins.id, w, time '09:00', time '13:00', 15 from ins, generate_series(1,5) w;
