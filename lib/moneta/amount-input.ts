// Accept explicit whole-rupiah amounts only. Both bank and Indonesian separators.
export function parseInputAmount(raw: unknown): number {
  const s = String(raw ?? "")
    .trim()
    .replace(/^(?:IDR|Rp)\s*/i, "");
  const match =
    /^(-?)(\d{1,3}(?:\.\d{3})+)(?:,00)?$/.exec(s) ||
    /^(-?)(\d{1,3}(?:,\d{3})+)(?:\.00)?$/.exec(s) ||
    /^(-?)(\d+)(?:[.,]00)?$/.exec(s);
  const n = match ? Number(match[1] + match[2].replace(/[.,]/g, "")) : NaN;
  if (!Number.isSafeInteger(n) || Math.abs(n) > 9e12)
    throw new Error("Masukkan nominal rupiah bulat, misalnya 35.000.");
  return n;
}
