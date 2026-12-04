import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { randomBytes } from "node:crypto";
import { Webhook } from "svix";
import ts from "typescript";
test("signed email ingestion rejects forgery and does not reset reviewed receipts on replay", async () => {
  const originalFetch = globalThis.fetch,
    originalDeno = globalThis.Deno;
  const secret = "whsec_" + randomBytes(32).toString("base64");
  let handler;
  const config = {
    SUPABASE_URL: "https://unit-test.supabase.co",
    SUPABASE_SERVICE_ROLE_KEY: "unit-test-server-key",
    RESEND_API_KEY: "re_test",
    RESEND_WEBHOOK_SECRET: secret,
    RECEIVING_DOMAIN: "receipts.example.com",
  };
  globalThis.Deno = {
    env: { get: (name) => config[name] },
    serve: (fn) => {
      handler = fn;
    },
  };
  const raw = await readFile(
    new URL("../supabase/functions/email-ingest/index.ts", import.meta.url),
    "utf8",
  );
  let code = ts.transpileModule(raw, {
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.ESNext,
    },
  }).outputText;
  code = code
    .replace(
      "npm:@supabase/supabase-js@2.117.2",
      import.meta.resolve("@supabase/supabase-js"),
    )
    .replace("npm:svix@1.96.1", import.meta.resolve("svix"))
    .replace(
      "../_shared/receipt.mjs",
      new URL("../supabase/functions/_shared/receipt.mjs", import.meta.url)
        .href,
    );
  await import(
    "data:text/javascript;base64," + Buffer.from(code).toString("base64")
  );
  const owner = "10000000-0000-4000-8000-000000000001",
    token = "1234567890abcdef1234567890abcdef";
  let calls = [],
    replay = false,
    inserted = null;
  globalThis.fetch = async (input, init) => {
    const request = input instanceof Request ? input : new Request(input, init);
    const url = new URL(request.url);
    calls.push(url.pathname);
    let data;
    if (url.pathname === "/rest/v1/profiles")
      data = [{ id: owner, inbound_token: token }];
    else if (
      url.pathname === "/rest/v1/email_receipts" &&
      request.method === "GET"
    )
      data = replay ? [{ user_id: owner }] : [];
    else if (
      url.pathname === "/rest/v1/email_receipts" &&
      request.method === "POST"
    ) {
      inserted = await request.json();
      data = [];
    } else if (url.pathname.startsWith("/emails/receiving/"))
      data = {
        subject: "Payment receipt",
        from: "shop@example.com",
        created_at: "2026-10-01T12:00:00Z",
        text: "Merchant: Tuku\nTotal paid: Rp38.000\nDate: 2026-10-01",
      };
    else throw new Error("Unexpected request " + url.pathname);
    return new Response(JSON.stringify(data), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  };
  const event = {
    type: "email.received",
    data: {
      email_id: "12345678-1234-1234-1234-123456789abc",
      to: ["receipts+" + token + "@receipts.example.com"],
    },
  };
  const payload = JSON.stringify(event),
    id = "msg_test",
    timestamp = new Date(),
    signature = new Webhook(secret).sign(id, timestamp, payload);
  const req = (sig = signature, body = payload) =>
    new Request("https://functions.example.com/email-ingest", {
      method: "POST",
      body,
      headers: {
        "svix-id": id,
        "svix-timestamp": String(Math.floor(timestamp.getTime() / 1000)),
        "svix-signature": sig,
      },
    });
  try {
    assert.equal((await handler(req("v1,invalid"))).status, 401);
    assert.equal(calls.length, 0, "invalid signatures never access database");
    assert.equal((await handler(req())).status, 200);
    assert.equal(inserted[0].amount, 38000);
    assert.equal(inserted[0].user_id, owner);
    assert.equal(
      inserted[0].status,
      undefined,
      "new receipts use pending default",
    );
    calls = [];
    inserted = null;
    replay = true;
    assert.equal((await handler(req())).status, 200);
    assert.equal(inserted, null);
    assert.equal(
      calls.some((p) => p.startsWith("/emails/receiving/")),
      false,
      "replay does not refetch or reset data",
    );
    const wrong = JSON.stringify({
      ...event,
      data: { ...event.data, to: ["receipts+" + token + "@other.example.com"] },
    });
    calls = [];
    assert.equal(
      (
        await handler(
          req(new Webhook(secret).sign(id, timestamp, wrong), wrong),
        )
      ).status,
      200,
    );
    assert.equal(calls.length, 0, "other domain is ignored");
  } finally {
    globalThis.fetch = originalFetch;
    globalThis.Deno = originalDeno;
  }
});
