-- Lets signed-in browsers receive their own new notifications live (row-level security still applies).
alter publication supabase_realtime add table public.notifications;
