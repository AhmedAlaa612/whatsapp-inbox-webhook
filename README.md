# WhatsApp Inbox

A WhatsApp dashboard to view and reply to messages.

---

## Setup (5 steps)

### 1. Install dependencies
```bash
npm install
```

### 2. Fill in your `.env.local`
```
NEXT_PUBLIC_SUPABASE_URL=      
NEXT_PUBLIC_SUPABASE_ANON_KEY=   
WHATSAPP_TOKEN=  
PHONE_NUMBER_ID=                 
WHATSAPP_VERIFY_TOKEN=           ← any random string
```

### 3. Create Supabase tables
Go to Supabase project → SQL Editor → paste and run `supabase_schema.sql`

Then add this function too:
```sql
create or replace function increment_unread(contact_phone text)
returns void as $$
  update contacts set unread_count = unread_count + 1 where id = contact_phone;
$$ language sql;
```

### 4. Register webhook with Meta
Expose your local server with ngrok:
```bash
ngrok http 3000
```

In Meta Developer Portal → WhatsApp → Configuration → Webhook:
- Callback URL: https://your-ngrok-url.ngrok.io/api/webhook
- Verify token: same as WHATSAPP_VERIFY_TOKEN
- Subscribe to: messages

### 5. Run it
```bash
npm run dev
```

---

## Deploy to production (Vercel)
```bash
npx vercel
```
Add env variables in Vercel dashboard, then update webhook URL in Meta portal.
