# Implementation plan

Each phase ends with: what was built, files changed, DB changes, what works, what remains, exact next steps.

| Phase | Scope | Status |
|---|---|---|
| 0 | Architecture, design system, Supabase project, migrations 0001-0006, seed | Done |
| 1 | Public shell, theme switcher, glass UI, lazy 3D hero with static fallback, department listing from DB, email-OTP sign-in, protected routes | Done (needs install + keys) |
| 1b | Patient registration + email verification (signUp + OTP type `signup`), patient profile, password reset | Done (needs install + keys) |
| 2 | Admin: departments/doctors/schedules CRUD, settings editor, public pages (doctors, contact; FAQ, legal, emergency, careers still to do), booking UI wired to `get_available_slots` / `book_appointment` | Done (needs install + keys) |
| 3 | Queue: queues, queue_tokens, queue_events, reception console, Realtime display screen, statistical wait-time estimate | Done (needs install + keys) |
| 4 | Clinical: consultations, notes, prescriptions, vitals, EMR audit | Done (needs install + keys; amendments/addenda still to do) |
| 5 | Lab, radiology, pharmacy (stock-safe dispensing functions) | Planned |
| 6 | Billing (numeric money, transactional payments), IPD, wards/beds with exclusion constraints | Planned |
| 7 | Emergency, ambulance, blood bank, inventory, HR | Planned |
| 8 | Notifications (in-app + email via Edge Function), analytics, exports | Planned |
| 9 | AI: waiting-time stats, no-show model when data exists, slot recommendations. Informational only | Planned |
| 10 | Test suite (pgTAP for RLS and double-booking), responsive checks, Vercel deploy | Planned |

## Key decisions
- Authorization lives in Postgres RLS and `SECURITY DEFINER` functions. Route guards are UX only.
- Signup trigger always grants `patient`. Staff roles are granted by a super admin only.
- Double booking is blocked by a GiST exclusion constraint (doctor and patient), not application code.
- Clinic time zone is `Asia/Kolkata`; timestamps are `timestamptz`.
- AI never triages. Emergency priority follows hospital clinical procedure.
