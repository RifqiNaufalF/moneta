export type Wallet = {
  id: string;
  user_id?: string;
  name: string;
  kind: string;
  icon?: string | null;
  opening_balance: number;
  color: string;
};
export type Transaction = {
  id: string;
  user_id?: string;
  wallet_id: string;
  kind: "income" | "expense" | "transfer";
  amount: number;
  category: string;
  merchant: string;
  note: string;
  occurred_on: string;
  direction?: number;
  transfer_id?: string | null;
  source_email_id?: string | null;
};
export type Goal = {
  id: string;
  user_id?: string;
  name: string;
  target_amount: number;
  saved_amount: number;
  target_date: string | null;
  color: string;
};
export type Receipt = {
  id: string;
  subject: string;
  sender: string;
  merchant: string;
  amount: number | null;
  occurred_on: string;
  status: "pending" | "approved" | "dismissed";
  body_text: string;
  parse_note: string;
  received_at: string;
};
export type Profile = {
  id: string;
  display_name: string;
  inbound_token: string;
};
export type Dataset = {
  wallets: Wallet[];
  transactions: Transaction[];
  goals: Goal[];
  inbox: Receipt[];
  profile: Profile | null;
};
export const categories = [
  "Food & drinks",
  "Shopping",
  "Transport",
  "Bills",
  "Entertainment",
  "Health",
  "Travel",
  "Other",
];
export const colors = ["#E3F54C", "#FF72AD", "#39FFF3", "#A897F2"];
export const money = (n: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(n);
export const compactMoney = (n: number) =>
  new Intl.NumberFormat("en", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(n);
export function today() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}
export function monthLabel(month: string) {
  return new Intl.DateTimeFormat("en", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(month + "-01T00:00:00Z"));
}
export function positiveAmount(
  raw: FormDataEntryValue | null,
  allowZero = false,
) {
  const n = Number(raw);
  if (
    raw === null ||
    String(raw).trim() === "" ||
    !Number.isSafeInteger(n) ||
    n < (allowZero ? 0 : 1) ||
    n > 9_000_000_000_000
  )
    throw new Error(
      "Enter a whole rupiah amount between " +
        (allowZero ? "0" : "1") +
        " and 9 trillion.",
    );
  return n;
}
export function walletBalance(w: Wallet, rows: Transaction[]) {
  return (
    Number(w.opening_balance) +
    rows
      .filter((t) => t.wallet_id === w.id)
      .reduce(
        (n, t) =>
          n +
          (t.kind === "income"
            ? 1
            : t.kind === "expense"
              ? -1
              : Number(t.direction)) *
            Number(t.amount),
        0,
      )
  );
}
export function monthlyTotals(rows: Transaction[], month: string) {
  const filtered = rows.filter((t) => t.occurred_on.startsWith(month));
  const income = filtered
    .filter((t) => t.kind === "income")
    .reduce((n, t) => n + Number(t.amount), 0);
  const expense = filtered
    .filter((t) => t.kind === "expense")
    .reduce((n, t) => n + Number(t.amount), 0);
  return {
    rows: filtered,
    income,
    expense,
    saving: income - expense,
    rate: income > 0 ? Math.round(((income - expense) / income) * 100) : 0,
  };
}
export const emptyData: Dataset = {
  wallets: [],
  transactions: [],
  goals: [],
  inbox: [],
  profile: null,
};
export function makeDemo(): Dataset {
  const m = today().slice(0, 7);
  const day = Math.min(Number(today().slice(-2)), 28);
  const dates = [1, Math.min(day, 2), Math.min(day, 3)];
  return {
    profile: { id: "demo", display_name: "Naufal", inbound_token: "demo" },
    wallets: [
      {
        id: "w1",
        name: "Everyday account",
        kind: "Bank",
        opening_balance: 8500000,
        color: colors[0],
      },
      {
        id: "w2",
        name: "GoPay",
        kind: "E-wallet",
        opening_balance: 1250000,
        color: colors[1],
      },
      {
        id: "w3",
        name: "Cash",
        kind: "Cash",
        opening_balance: 500000,
        color: colors[2],
      },
    ],
    transactions: [
      {
        id: "t1",
        wallet_id: "w1",
        kind: "income",
        amount: 15000000,
        category: "Salary",
        merchant: "Monthly salary",
        note: "",
        occurred_on: m + "-01",
      },
      ...[
        ["Kopi Tuku", 38000, "Food & drinks", "w2"],
        ["Weekly groceries", 425000, "Shopping", "w1"],
        ["Grab ride", 54000, "Transport", "w2"],
        ["Internet bill", 350000, "Bills", "w1"],
        ["Gym membership", 400000, "Health", "w1"],
        ["Dinner with friends", 185000, "Food & drinks", "w1"],
        ["Cinema", 100000, "Entertainment", "w2"],
        ["Lunch", 45000, "Food & drinks", "w3"],
      ].map((r, i) => ({
        id: "t" + (i + 2),
        wallet_id: String(r[3]),
        kind: "expense" as const,
        amount: Number(r[1]),
        category: String(r[2]),
        merchant: String(r[0]),
        note: "",
        occurred_on: m + "-" + String(dates[i % 3]).padStart(2, "0"),
      })),
    ],
    goals: [
      {
        id: "g1",
        name: "Emergency fund",
        target_amount: 50000000,
        saved_amount: 28500000,
        target_date: null,
        color: colors[0],
      },
      {
        id: "g2",
        name: "Japan trip",
        target_amount: 30000000,
        saved_amount: 8250000,
        target_date: new Date(new Date().getFullYear() + 1, 3, 1)
          .toISOString()
          .slice(0, 10),
        color: colors[1],
      },
    ],
    inbox: [
      {
        id: "r1",
        subject: "Your payment receipt",
        sender: "receipts@example.com",
        merchant: "Tokopedia",
        amount: 249000,
        occurred_on: today(),
        status: "pending",
        body_text:
          "Merchant: Tokopedia\nTotal paid: Rp249.000\nDate: " + today(),
        parse_note: "Review merchant, date, and amount before adding.",
        received_at: new Date().toISOString(),
      },
    ],
  };
}
