-- Phone calls from CallRail land in the same leads table as web leads.
-- callrail_id is CallRail's call id; unique so a call is stored once however
-- often the sync runs. Ordinary web leads leave it null.
alter table public.leads add column if not exists callrail_id text;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'leads_callrail_id_key') then
    alter table public.leads add constraint leads_callrail_id_key unique (callrail_id);
  end if;
end $$;
