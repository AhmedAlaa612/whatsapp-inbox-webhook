import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
);

// GET — Meta webhook verification
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const mode = searchParams.get("hub.mode");
  const token = searchParams.get("hub.verify_token");
  const challenge = searchParams.get("hub.challenge");

  if (mode === "subscribe" && token === process.env.WHATSAPP_VERIFY_TOKEN) {
    return new NextResponse(challenge, { status: 200 });
  }
  return new NextResponse("Forbidden", { status: 403 });
}

// POST — Receive incoming WhatsApp messages
export async function POST(req: NextRequest) {
  const body = await req.json();
  console.log("Incoming webhook body:", JSON.stringify(body, null, 2));

  try {
    const entry = body.entry?.[0];
    const changes = entry?.changes?.[0];
    const value = changes?.value;

    if (!value?.messages) {
      return NextResponse.json({ status: "no messages" });
    }

    const message = value.messages[0];
    const contact = value.contacts?.[0];

    const phone = message.from; // e.g. "201012345678"
    const name = contact?.profile?.name || phone;
    const text = message.text?.body || "[unsupported message type]";

    console.log("Processed message:", { phone, name, text });

    // Upsert contact
    const { error: contactError } = await supabase.from("contacts").upsert(
      {
        id: phone,
        name,
        last_message: text,
        last_message_at: new Date().toISOString(),
        unread_count: 1, // increment logic can be added later
      },
      { onConflict: "id", ignoreDuplicates: false },
    );

    if (contactError) console.error("Contact Upsert Error:", contactError);

    // Increment unread count
    const { error: rpcError } = await supabase.rpc("increment_unread", {
      contact_phone: phone,
    });
    if (rpcError) console.error("RPC Error:", rpcError);

    // Insert message
    const { error: messageError } = await supabase.from("messages").insert({
      contact_id: phone,
      direction: "inbound",
      body: text,
      status: "delivered",
    });

    if (messageError) console.error("Message Insert Error:", messageError);
  } catch (err) {
    console.error("Webhook processing error:", err);
  }

  return NextResponse.json({ status: "ok" });
}
