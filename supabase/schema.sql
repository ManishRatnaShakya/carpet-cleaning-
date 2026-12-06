-- Carpet cleaning site: everything the project needs in Supabase.
-- Run once: Dashboard > SQL Editor > New query > paste all > Run. Safe to run again.

-- 1. Site data: one JSON document holding settings, services, areas, portfolio, leads, bookings, admin login.
create table if not exists public.app_state (
  id         text primary key,
  data       jsonb not null,
  updated_at timestamptz not null default now()
);

-- 2. Lock it down. Row level security on with no policies means the public (anon) and logged-in
--    keys can read nothing; only the server's secret / service_role key can.
alter table public.app_state enable row level security;
revoke all on public.app_state from anon, authenticated;
grant all on public.app_state to service_role;

-- 3. Storage buckets (the server also creates these on startup if they are missing).
--    uploads         public: admin images shown on the website
--    booking-photos  private: customer photos, served only through booking links or the admin
insert into storage.buckets (id, name, public) values
  ('uploads', 'uploads', true),
  ('booking-photos', 'booking-photos', false)
on conflict (id) do nothing;

-- 4. Make the API see the new table straight away.
notify pgrst, 'reload schema';
