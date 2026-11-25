-- Incoming texts on the business number (CallRail), one row per message.
--
-- The text sync (lib/callrailTexts.ts) writes a row before it acts on a text,
-- so a text is handled once however often the sync runs. STOP replies are kept
-- here with the time they arrived, which is the record that an opt-out by text
-- was honored. Additive only. Service role access only (RLS on, no policies).
create table if not exists public.text_replies (
  id text primary key,                 -- CallRail message id
  conversation_id text not null,       -- CallRail conversation id
  received_at timestamptz not null,
  phone text not null,                 -- E.164
  content text,
  kind text not null,                  -- stop | yes | reply
  signup_id uuid,                      -- alert_signups row with this phone, if any
  alert_reply boolean not null default false, -- answering one of our storm-alert texts
  lead_id uuid,                        -- leads row it was filed under
  emailed boolean not null default false,
  opted_out boolean not null default false,   -- STOP that ended storm alerts
  created_at timestamptz not null default now()
);
create index if not exists text_replies_conversation_idx on public.text_replies (conversation_id, received_at desc);
create index if not exists text_replies_received_idx on public.text_replies (received_at desc);
create index if not exists text_replies_phone_idx on public.text_replies (phone);
comment on table public.text_replies is
  'Incoming texts from CallRail, handled once each: STOP ends storm alerts, anything else is filed as a lead and emailed.';
alter table public.text_replies enable row level security;
