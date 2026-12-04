import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { readFile } from "node:fs/promises";
const source = await readFile(
  new URL("../lib/moneta/model.ts", import.meta.url),
  "utf8",
);
const code = ts.transpileModule(source, {
  compilerOptions: {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.ESNext,
  },
}).outputText;
const { walletBalance, monthlyTotals, positiveAmount } = await import(
  "data:text/javascript;base64," + Buffer.from(code).toString("base64")
);
test("all-time balances and monthly totals treat transfers consistently", () => {
  const wallet = { id: "a", opening_balance: 100000 },
    rows = [
      {
        wallet_id: "a",
        kind: "income",
        amount: 200000,
        occurred_on: "2026-09-01",
      },
      {
        wallet_id: "a",
        kind: "expense",
        amount: 50000,
        occurred_on: "2026-10-02",
      },
      {
        wallet_id: "a",
        kind: "transfer",
        direction: -1,
        amount: 25000,
        occurred_on: "2026-10-02",
      },
      {
        wallet_id: "b",
        kind: "transfer",
        direction: 1,
        amount: 25000,
        occurred_on: "2026-10-02",
      },
    ];
  assert.equal(walletBalance(wallet, rows), 225000);
  const october = monthlyTotals(rows, "2026-10");
  assert.equal(october.income, 0);
  assert.equal(october.expense, 50000);
  assert.equal(october.saving, -50000);
  const september = monthlyTotals(rows, "2026-09");
  assert.equal(september.income, 200000);
  assert.equal(september.expense, 0);
});
test("financial entry amounts reject blanks, decimals, and unsafe numbers", () => {
  assert.equal(positiveAmount("45000"), 45000);
  for (const n of [null, "", "-1", "0", "1.5", "NaN", "9000000000001"])
    assert.throws(() => positiveAmount(n));
  assert.equal(positiveAmount("0", true), 0);
});
