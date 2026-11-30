-- Cloud progress is private to the authenticated player through the existing profiles policies.
alter table public.profiles
  add column if not exists progress jsonb not null default '{}'::jsonb;

alter table public.profiles enable row level security;
