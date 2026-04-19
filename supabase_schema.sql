-- Run this in your Supabase SQL editor

create table if not exists contacts (
  id text primary key,           -- WhatsApp phone number e.g. "201012345678"
  name text,
  last_message text,
  last_message_at timestamptz default now(),
  unread_count int default 0
);

create table if not exists messages (
  id uuid primary key default gen_random_uuid(),
  contact_id text references contacts(id),
  direction text check (direction in ('inbound', 'outbound')),
  body text not null,
  status text default 'delivered',  -- delivered, read, failed
  created_at timestamptz default now()
);

-- Enable realtime on both tables
alter publication supabase_realtime add table contacts;
alter publication supabase_realtime add table messages;

-- Index for fast message lookup per contact
create index if not exists messages_contact_id_idx on messages(contact_id, created_at desc);
