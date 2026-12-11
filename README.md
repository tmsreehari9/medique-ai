# Lifecare Multispeciality Hospital: management platform

Kaduthuruthy, Kottayam, Kerala. React + TypeScript + Vite + Tailwind + Supabase (Postgres, Auth, Realtime, Storage).
All data in this repository is fictional demonstration data.

## Run locally
1. `npm install` (then `npm test` runs the unit tests)
2. Create a Supabase project. Copy `.env.example` to `.env.local` and fill in the project URL and **anon** key.
3. Apply migrations in order: `supabase db push` (Supabase CLI) or paste `supabase/migrations/*.sql` into the SQL editor in order.
4. Optional demo data: run `supabase/seed.sql`.
5. `npm run dev`

## Email OTP (production)
In Supabase: Authentication → Providers → Email: enable "Confirm email". Authentication → Email Templates: include `{{ .Token }}` for the 6-digit code.
Authentication → SMTP: configure your own SMTP provider (Gmail SMTP with an App Password works for a small prototype; use a transactional provider for real traffic).
Supabase's built-in mailer is only for testing and is heavily rate-limited. Enter SMTP credentials only in the Supabase dashboard, never in this repo.

## First super admin
Register normally, then in the SQL editor:
`insert into public.user_roles(user_id, role) select id, 'super_admin' from public.profiles where email = 'you@example.com';`

## Deploy
Push to GitHub, import in Vercel, set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. `vercel.json` handles SPA routing.

## Free-tier limits (check current pricing)
Supabase free projects have database size, storage, bandwidth and auth-email limits, and can pause after inactivity. Vercel hobby plans are for non-commercial use. Neither offers unlimited OTP email.

## Before real patients
Needs security review, legal/privacy review under Indian law (e.g. DPDP Act), and clinical validation.

See `docs/IMPLEMENTATION_PLAN.md` and `docs/DESIGN_SYSTEM.md`.

## Email templates needed for registration
Supabase → Authentication → Email Templates: "Confirm signup" must contain `{{ .Token }}` (6-digit code). "Reset password" keeps its link.
Add `http://localhost:5173/reset-password` and your Vercel URL + `/reset-password` under Authentication → URL Configuration → Redirect URLs.
Migrations `0007` to `0010` are required: it blocks patients from editing their ID, email or role-related columns.

## Queue notes
- Public screen `/queue` polls every 5 s and shows token numbers only. Staff consoles (`/reception`, `/doctor`) and the patient token card use Supabase Realtime (row-level security applies to those events).
- A doctor sees `/doctor` only after their `doctors.user_id` is set to their login: `update public.doctors set user_id = (select id from public.profiles where email='doctor@example.com') where doctor_code='DR-0001';` and grant the role: `insert into public.user_roles(user_id, role) select id,'doctor' from public.profiles where email='doctor@example.com';`
- Wait estimates are statistical (queue length x average consultation time from the last 30 days, 10 minutes until 5 visits exist). They are informational only.

## Clinical records notes
- Consultations are written only through `save_consultation()`. Once finalised, the database refuses any change (`record_final`). Corrections will use signed addenda (planned).
- Doctors see a patient's finalised history for continuity of care; every time a doctor opens a consultation it is written to `record_access_logs` (readable by the super admin only). Hospital admins cannot read clinical content.
- Prescription items are free text for now; the pharmacy phase links them to the medicine catalogue and stock.
- Use fictional patients only until a security, privacy and clinical validation review is complete.
