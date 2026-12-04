// Conservative text-only parser: never treat a guessed number as final.
export function htmlToText(html = "") {
  return html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, "")
    .replace(/<\/(?:p|div|tr|h[1-6])\s*>|<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;|&#160;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/[ \t]+/g, " ")
    .replace(/\n +/g, "\n")
    .trim()
    .slice(0, 12000);
}
export function parseIDR(raw) {
  let text = raw.trim().replace(/\s/g, "");
  // Indonesian separators and explicit zero cents only. Never silently round.
  if (/^\d{1,3}(?:\.\d{3})+(?:,00)?$/.test(text))
    text = text.replace(/,00$/, "").replace(/\./g, "");
  else if (/^\d{1,3}(?:,\d{3})+(?:\.00)?$/.test(text))
    text = text.replace(/\.00$/, "").replace(/,/g, "");
  else if (/^\d+(?:[.,]00)?$/.test(text)) text = text.replace(/[.,]00$/, "");
  else return null;
  const n = Number(text);
  return Number.isSafeInteger(n) && n > 0 && n <= 9000000000000 ? n : null;
}
export function parseReceipt({
  subject = "",
  text = "",
  receivedAt = new Date().toISOString(),
}) {
  const body = text.slice(0, 12000);
  const candidates = [];
  // Require an explicit total/paid label and Rp/IDR currency. Multiple different
  // labelled totals are ambiguous (e.g. subtotal vs total, old forwarded mail).
  const pattern =
    /(?:grand\s+total|total\s+(?:paid|payment|amount|pembayaran|bayar|transaksi)|amount\s+(?:paid|charged)|jumlah\s+(?:pembayaran|bayar|transaksi)|total)\s*[:=\-]?\s*(?:Rp\.?|IDR)\s*([0-9][0-9.,]*)/gi;
  for (const match of body.matchAll(pattern)) {
    const n = parseIDR(match[1]);
    if (n !== null) candidates.push(n);
    else candidates.push(null);
  }
  const values = [...new Set(candidates)];
  const amount = values.length === 1 && values[0] !== null ? values[0] : null;
  const merchant =
    body
      .match(
        /(?:merchant|nama\s+merchant|toko|penjual)\s*:\s*([^\n\r]{1,100})/i,
      )?.[1]
      ?.trim() ||
    subject.replace(/^(?:fwd?|re)\s*:\s*/gi, "").slice(0, 100) ||
    "Email receipt";
  const dateMatch = body.match(
    /(?:date|tanggal)\s*:\s*(\d{4}-\d{2}-\d{2})/i,
  )?.[1];
  const validDate =
    !!dateMatch &&
    dateMatch >= "1900-01-01" &&
    dateMatch <= "2100-12-31" &&
    !Number.isNaN(new Date(dateMatch + "T00:00:00Z").getTime()) &&
    new Date(dateMatch + "T00:00:00Z").toISOString().slice(0, 10) === dateMatch;
  const occurred_on = validDate
    ? dateMatch
    : new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Jakarta",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(new Date(receivedAt));
  const parse_note =
    (amount === null
      ? "No unambiguous IDR total found. Enter the amount manually."
      : "Suggested IDR total found. Confirm it against the original receipt.") +
    (validDate
      ? " Check the transaction date and merchant."
      : " Date defaults to the day received; correct it if needed.");
  return { merchant, amount, occurred_on, body_text: body, parse_note };
}
