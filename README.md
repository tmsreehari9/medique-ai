# MediQueue Hospital
Next.js + MongoDB Atlas.
1. Create a free MongoDB Atlas cluster and database user. Under Network Access allow 0.0.0.0/0 (needed for Vercel; use a strong database password).
2. Push these files to GitHub.
3. In Vercel set Framework Preset to Next.js and add MONGODB_URI, JWT_SECRET, ADMIN_PASSWORD (see .env.example).
4. Deploy. Log in as `admin`, then add doctors.
Local: copy .env.example to .env.local, then `npm install && npm run dev`.
Not yet included: email/SMS verification, rescheduling, analytics, notifications, login rate limiting.
