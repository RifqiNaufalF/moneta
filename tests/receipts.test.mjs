import { test } from "node:test";
import assert from "node:assert/strict";
import {
  parseReceipt,
  parseIDR,
  htmlToText,
} from "../supabase/functions/_shared/receipt.mjs";
test("IDR amount formats stay exact", () => {
  for (const s of ["249000", "249.000", "249.000,00", "249,000", "249,000.00"])
    assert.equal(parseIDR(s), 249000);
  for (const s of ["0", "-1", "1.234,50", "12.34", "abc", "9000000000001"])
    assert.equal(parseIDR(s), null);
});
test("extract labelled total, merchant, and valid transaction date", () => {
  const p = parseReceipt({
    text: "Merchant: Tuku\nTotal paid: Rp38.000\nDate: 2026-10-01",
    receivedAt: "2026-10-02T00:00:00Z",
  });
  assert.equal(p.amount, 38000);
  assert.equal(p.merchant, "Tuku");
  assert.equal(p.occurred_on, "2026-10-01");
});
test("ambiguity and missing totals need manual review", () => {
  assert.equal(
    parseReceipt({ text: "Total: Rp100.000\nTotal paid: Rp110.000" }).amount,
    null,
  );
  assert.equal(
    parseReceipt({ text: "Your balance: Rp1.000.000" }).amount,
    null,
  );
  assert.equal(parseReceipt({ text: "Total: USD 10.00" }).amount, null);
});
test("invalid dates default to received day in Jakarta", () => {
  assert.equal(
    parseReceipt({
      text: "Date: 2026-02-31",
      receivedAt: "2026-10-01T22:00:00Z",
    }).occurred_on,
    "2026-10-02",
  );
});
test("HTML content becomes plain inert text without scripts or styling", () => {
  assert.equal(
    htmlToText(
      "<style>bad</style><p>Merchant: Shop</p><script>alert(1)</script><p>Total: Rp10.000</p>",
    ),
    "Merchant: Shop\nTotal: Rp10.000",
  );
});
