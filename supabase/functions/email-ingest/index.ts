import { createClient } from "npm:@supabase/supabase-js@2.117.2";
import { Webhook } from "npm:svix@1.96.1";
import { htmlToText, parseReceipt } from "../_shared/receipt.mjs";
const reply = (status: number, message: string) =>
  new Response(JSON.stringify({ message }), {
    status,
    headers: { "Content-Type": "application/json" },
  });
const required = (name: string) => {
  const value = Deno.env.get(name);
  if (!value) throw new Error("Missing server configuration");
  return value;
};
Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return reply(405, "Method not allowed");
  if (Number(req.headers.get("content-length") || 0) > 256000)
    return reply(413, "Payload too large");
  let raw: string;
  try {
    raw = await req.text();
    if (raw.length > 256000) return reply(413, "Payload too large");
  } catch {
    return reply(400, "Invalid body");
  }
  let event: { type: string; data: { email_id: string; to: string[] } };
  try {
    event = new Webhook(required("RESEND_WEBHOOK_SECRET")).verify(raw, {
      "svix-id": req.headers.get("svix-id") || "",
      "svix-timestamp": req.headers.get("svix-timestamp") || "",
      "svix-signature": req.headers.get("svix-signature") || "",
    }) as typeof event;
  } catch {
    return reply(401, "Invalid webhook signature");
  }
  if (event.type !== "email.received") return reply(200, "Ignored event");
  if (
    !event.data ||
    typeof event.data.email_id !== "string" ||
    !/^[a-f0-9-]{36}$/i.test(event.data.email_id) ||
    !Array.isArray(event.data.to)
  )
    return reply(400, "Invalid event");
  try {
    const domain = required("RECEIVING_DOMAIN").trim().toLowerCase();
    // The recipient token selects an owner. The sender/subject cannot select one.
    const tokens = [
      ...new Set(
        event.data.to
          .map((address) =>
            String(address)
              .trim()
              .toLowerCase()
              .match(/^receipts\+([a-f0-9]{32})@([^\s<>]+)$/),
          )
          .filter((match) => match && match[2] === domain)
          .map((match) => match![1]),
      ),
    ];
    if (!tokens.length) return reply(200, "No matching recipient");
    const db = createClient(
      required("SUPABASE_URL"),
      required("SUPABASE_SERVICE_ROLE_KEY"),
      { auth: { persistSession: false, autoRefreshToken: false } },
    );
    const { data: owners, error: ownerError } = await db
      .from("profiles")
      .select("id,inbound_token")
      .in("inbound_token", tokens);
    if (ownerError) throw ownerError;
    if (!owners?.length) return reply(200, "No matching recipient");
    // Replays are safe: never upsert and reset an approved/dismissed receipt.
    const { data: existing, error: existingError } = await db
      .from("email_receipts")
      .select("user_id")
      .eq("provider_email_id", event.data.email_id)
      .in(
        "user_id",
        owners.map((o) => o.id),
      );
    if (existingError) throw existingError;
    const missing = owners.filter(
      (o) => !existing?.some((e) => e.user_id === o.id),
    );
    if (!missing.length) return reply(200, "Already received");
    const emailResponse = await fetch(
      "https://api.resend.com/emails/receiving/" +
        encodeURIComponent(event.data.email_id),
      {
        headers: { Authorization: "Bearer " + required("RESEND_API_KEY") },
        signal: AbortSignal.timeout(15000),
      },
    );
    if (!emailResponse.ok) throw new Error("Email fetch failed");
    const email = await emailResponse.json();
    let text = typeof email.text === "string" ? email.text : "";
    // Never fetch remote images or attachment URLs; HTML is converted to inert text.
    if (!text && typeof email.html === "string") text = htmlToText(email.html);
    const subject = String(email.subject || "Email receipt").slice(0, 300),
      sender = String(email.from || "").slice(0, 300);
    const parsed = parseReceipt({
      subject,
      text,
      receivedAt: email.created_at || new Date().toISOString(),
    });
    const { error } = await db.from("email_receipts").upsert(
      missing.map((owner) => ({
        user_id: owner.id,
        provider_email_id: event.data.email_id,
        subject,
        sender,
        ...parsed,
      })),
      { onConflict: "user_id,provider_email_id", ignoreDuplicates: true },
    );
    if (error) throw error;
    return reply(200, "Receipt queued for review");
  } catch {
    console.error("Receipt ingestion failed; provider should retry.");
    return reply(500, "Please retry");
  }
});
