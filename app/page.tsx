"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import type { User } from "@supabase/supabase-js";
import {
  LayoutDashboard,
  ArrowLeftRight,
  Wallet as WalletIcon,
  Target,
  Inbox,
  Settings,
  Plus,
  Sun,
  Moon,
  LogOut,
  ChevronLeft,
  ChevronRight,
  TrendingUp,
  TrendingDown,
  ArrowUpRight,
  ArrowDownLeft,
  CreditCard,
  Banknote,
  Coffee,
  ShoppingBag,
  Car,
  Zap,
  Heart,
  Plane,
  CircleDollarSign,
  Check,
  RefreshCw,
  Smartphone,
  Copy,
  Trash2,
  Pencil,
  Search,
  Mail,
  X,
  LoaderCircle,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  Pie,
  PieChart,
  Cell,
} from "recharts";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogCancel,
  AlertDialogAction,
  AlertDialogFooter,
} from "@/components/ui/alert-dialog";
import {
  SidebarProvider,
  Sidebar,
  SidebarContent,
  SidebarHeader,
  SidebarFooter,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
} from "@/components/ui/sidebar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import { ChartContainer } from "@/components/ui/chart";
import { Toaster } from "@/components/ui/sonner";
import { toast } from "sonner";
import { configured, supabase, receivingDomain } from "@/lib/moneta/client";
import {
  categories,
  colors,
  money,
  compactMoney,
  today,
  monthLabel,
  positiveAmount,
  walletBalance,
  monthlyTotals,
  emptyData,
  makeDemo,
  type Dataset,
  type Wallet,
  type Transaction,
  type Receipt,
  type Goal,
} from "@/lib/moneta/model";

type Page =
  | "Overview"
  | "Transactions"
  | "Wallets"
  | "Goals"
  | "Email inbox"
  | "Settings";
type Modal =
  | { type: "transaction"; item?: Transaction; receipt?: Receipt }
  | { type: "wallet"; item?: Wallet }
  | { type: "goal"; item?: Goal }
  | { type: "contribute"; item: Goal }
  | { type: "transfer" }
  | null;
const nav = [
  { name: "Overview" as Page, icon: LayoutDashboard },
  { name: "Transactions" as Page, icon: ArrowLeftRight },
  { name: "Wallets" as Page, icon: WalletIcon },
  { name: "Goals" as Page, icon: Target },
  { name: "Email inbox" as Page, icon: Inbox },
];
const categoryIcons: Record<string, typeof Coffee> = {
  "Food & drinks": Coffee,
  Shopping: ShoppingBag,
  Transport: Car,
  Bills: Zap,
  Health: Heart,
  Travel: Plane,
};
const chartConfig = {
  income: { label: "Income", color: "#E3F54C" },
  expense: { label: "Expenses", color: "#FF72AD" },
};
function Picker({
  name,
  defaultValue,
  options,
  label,
  required = true,
}: {
  name: string;
  defaultValue?: string;
  options: { value: string; label: string }[];
  label: string;
  required?: boolean;
}) {
  return (
    <label className="field">
      {label}
      <Select name={name} defaultValue={defaultValue} required={required}>
        <SelectTrigger className="form-select">
          <SelectValue placeholder="Select an option" />
        </SelectTrigger>
        <SelectContent>
          {options.map((o) => (
            <SelectItem value={o.value} key={o.value}>
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </label>
  );
}
function Empty({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="empty">
      <CircleDollarSign size={30} />
      <h3>{title}</h3>
      <p>{description}</p>
      {action}
    </div>
  );
}
function Logo({ showDemo = false }: { showDemo?: boolean }) {
  return (
    <span className={`logo${showDemo ? " logo--with-demo" : ""}`}>
      <span className="logo-mark">m</span>

      <span>
        moneta<span className="logo-dot">.</span>
      </span>

      {showDemo && <span className="demo-chip">Demo</span>}
    </span>
  );
}
function Action({
  children,
  onClick,
}: {
  children: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button className="primary" onClick={onClick}>
      <Plus size={18} />
      {children}
    </button>
  );
}

export default function Moneta() {
  const [theme, setTheme] = useState("dark"),
    [user, setUser] = useState<User | null>(null),
    [authReady, setAuthReady] = useState(false),
    [demo, setDemo] = useState(false),
    [page, setPage] = useState<Page>("Overview"),
    [data, setData] = useState<Dataset>(emptyData),
    [month, setMonth] = useState(today().slice(0, 7)),
    [loading, setLoading] = useState(false),
    [loadError, setLoadError] = useState(""),
    [modal, setModal] = useState<Modal>(null),
    [busy, setBusy] = useState(false),
    [formError, setFormError] = useState(""),
    [confirm, setConfirm] = useState<{
      title: string;
      description: string;
      run: () => Promise<void>;
    } | null>(null),
    [filter, setFilter] = useState("all"),
    [walletFilter, setWalletFilter] = useState("all"),
    [query, setQuery] = useState(""),
    [online, setOnline] = useState(true),
    [authEmail, setAuthEmail] = useState(""),
    [codeSent, setCodeSent] = useState(false),
    [authError, setAuthError] = useState(""),
    [authBusy, setAuthBusy] = useState(false),
    [displayName, setDisplayName] = useState("");
  const userRef = useRef<User | null>(null);
  const requestSeq = useRef(0);
  const mutating = useRef(false);
  useEffect(() => {
    const saved = localStorage.getItem("moneta-theme");
    const initial =
      saved ||
      (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    setTheme(initial);
  }, []);
  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    localStorage.setItem("moneta-theme", theme);
  }, [theme]);
  useEffect(() => {
    setOnline(navigator.onLine);
    const fn = () => setOnline(navigator.onLine);
    window.addEventListener("online", fn);
    window.addEventListener("offline", fn);
    if ("serviceWorker" in navigator)
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    return () => {
      window.removeEventListener("online", fn);
      window.removeEventListener("offline", fn);
    };
  }, []);
  useEffect(() => {
    if (!supabase) {
      setAuthReady(true);
      return;
    }
    supabase.auth.getSession().then(({ data, error }) => {
      if (error) setAuthError(error.message);
      userRef.current = data.session?.user || null;
      setUser(userRef.current);
      setAuthReady(true);
    });
    const { data: subscription } = supabase.auth.onAuthStateChange(
      (event, session) => {
        userRef.current = session?.user || null;
        setUser(userRef.current);
        setAuthReady(true);
        if (event === "SIGNED_OUT") {
          requestSeq.current++;
          setData(emptyData);
          setModal(null);
          setConfirm(null);
        }
      },
    );
    return () => subscription.subscription.unsubscribe();
  }, []);
  async function allRows(table: string, order: string, secondOrder?: string) {
    const rows: any[] = [];
    for (let offset = 0; ; offset += 1000) {
      let query = supabase!
        .from(table)
        .select("*")
        .order(order, {
          ascending: table !== "transactions" && table !== "email_receipts",
        });
      if (secondOrder) query = query.order(secondOrder, { ascending: false });
      query = query.order("id");
      const { data: batch, error } = await query.range(offset, offset + 999);
      if (error) return { data: null, error };
      rows.push(...batch);
      if (batch.length < 1000) return { data: rows, error: null };
    }
  }
  async function reload() {
    const current = userRef.current;
    if (!supabase || !current) return;
    const seq = ++requestSeq.current;
    setLoading(true);
    setLoadError("");
    try {
      const results = await Promise.all([
        allRows("wallets", "created_at"),
        allRows("transactions", "occurred_on", "created_at"),
        allRows("goals", "created_at"),
        allRows("email_receipts", "received_at"),
        supabase.from("profiles").select("*").eq("id", current.id).single(),
      ]);
      for (const r of results) if (r.error) throw r.error;
      if (seq !== requestSeq.current || current.id !== userRef.current?.id)
        return;
      const profile = results[4].data;
      setData({
        wallets: results[0].data || [],
        transactions: results[1].data || [],
        goals: results[2].data || [],
        inbox: results[3].data || [],
        profile,
      });
      setDisplayName(profile?.display_name || "");
    } catch (e) {
      if (seq === requestSeq.current)
        setLoadError(
          e instanceof Error
            ? e.message
            : "Unable to load your data. Check your connection and try again.",
        );
    } finally {
      if (seq === requestSeq.current) setLoading(false);
    }
  }
  useEffect(() => {
    if (user && !demo) {
      void reload();
      const fn = () => {
        if (document.visibilityState === "visible") void reload();
      };
      document.addEventListener("visibilitychange", fn);
      return () => document.removeEventListener("visibilitychange", fn);
    }
  }, [user?.id, demo]);
  function open(m: Modal) {
    setFormError("");
    setModal(m);
  }
  async function mutate(action: () => Promise<void>, message: string) {
    if (mutating.current) return false;
    mutating.current = true;
    setBusy(true);
    setFormError("");
    try {
      if (!demo && !navigator.onLine)
        throw new Error("Reconnect before saving. Your input is still here.");
      await action();
      if (!demo) await reload();
      toast.success(message);
      return true;
    } catch (e) {
      const msg =
        e instanceof Error
          ? e.message
          : (e as { message?: string })?.message ||
            "Unable to save. Please try again.";
      setFormError(msg);
      toast.error(msg);
      return false;
    } finally {
      setBusy(false);
      mutating.current = false;
    }
  }
  async function result(p: PromiseLike<{ error: { message: string } | null }>) {
    const { error } = await p;
    if (error) throw new Error(error.message);
  }
  async function auth(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!supabase) return;
    setAuthBusy(true);
    setAuthError("");
    try {
      const f = new FormData(e.currentTarget);
      const email = String(f.get("email") || authEmail).trim();
      if (codeSent) {
        const { error } = await supabase.auth.verifyOtp({
          email: authEmail,
          token: String(f.get("code")).trim(),
          type: "email",
        });
        if (error) throw error;
        setCodeSent(false);
      } else {
        const { error } = await supabase.auth.signInWithOtp({
          email,
          options: {
            emailRedirectTo: window.location.origin,
            shouldCreateUser: true,
          },
        });
        if (error) throw error;
        setAuthEmail(email);
        setCodeSent(true);
      }
    } catch (e) {
      setAuthError((e as Error).message);
    } finally {
      setAuthBusy(false);
    }
  }
  async function signout() {
    if (demo) {
      setDemo(false);
      setData(emptyData);
      setModal(null);
      setConfirm(null);
      setPage("Overview");
      return;
    }
    if (supabase) {
      const { error } = await supabase.auth.signOut();
      if (error) toast.error(error.message);
      else {
        setData(emptyData);
        setPage("Overview");
        setAuthEmail("");
        setCodeSent(false);
      }
    }
  }
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    try {
      if (!modal) return;
      const id =
        modal.type === "contribute"
          ? modal.item.id
          : "item" in modal
            ? modal.item?.id
            : undefined;
      const success = await mutate(
        async () => {
          if (modal.type === "transaction") {
            const kind = String(f.get("kind")) as "income" | "expense";
            const wallet = String(f.get("wallet_id"));
            if (!data.wallets.some((w) => w.id === wallet))
              throw new Error("Choose one of your wallets first.");
            const row = {
              wallet_id: wallet,
              kind,
              amount: positiveAmount(f.get("amount")),
              category: String(f.get("category") || "Other"),
              merchant: String(f.get("merchant")).trim(),
              note: String(f.get("note") || "").trim(),
              occurred_on: String(f.get("occurred_on")),
              direction: null,
            };
            if (!row.merchant) throw new Error("Enter a description.");
            if (demo) {
              setData((d) => ({
                ...d,
                transactions: id
                  ? d.transactions.map((t) =>
                      t.id === id ? { ...t, ...row, direction: undefined } : t,
                    )
                  : [
                      { ...row, direction: undefined, id: crypto.randomUUID() },
                      ...d.transactions,
                    ],
                inbox: modal.receipt
                  ? d.inbox.map((r) =>
                      r.id === modal.receipt!.id
                        ? { ...r, status: "approved" }
                        : r,
                    )
                  : d.inbox,
              }));
            } else if (modal.receipt) {
              await result(
                supabase!.rpc("approve_receipt", {
                  p_receipt: modal.receipt.id,
                  p_wallet: wallet,
                  p_amount: row.amount,
                  p_merchant: row.merchant,
                  p_category: row.category,
                  p_date: row.occurred_on,
                  p_note: row.note,
                }),
              );
            } else if (id) {
              await result(
                supabase!.from("transactions").update(row).eq("id", id),
              );
            } else {
              await result(
                supabase!
                  .from("transactions")
                  .insert({ ...row, user_id: user!.id }),
              );
            }
          } else if (modal.type === "wallet") {
            const raw = Number(f.get("opening_balance"));
            if (!Number.isSafeInteger(raw) || Math.abs(raw) > 9e12)
              throw new Error("Enter a valid whole rupiah opening balance.");
            const row = {
              name: String(f.get("name")).trim(),
              kind: String(f.get("wallet_kind")),
              opening_balance: raw,
              color: String(f.get("color")),
            };
            if (demo)
              setData((d) => ({
                ...d,
                wallets: id
                  ? d.wallets.map((w) => (w.id === id ? { ...w, ...row } : w))
                  : [...d.wallets, { ...row, id: crypto.randomUUID() }],
              }));
            else if (id)
              await result(supabase!.from("wallets").update(row).eq("id", id));
            else
              await result(
                supabase!.from("wallets").insert({ ...row, user_id: user!.id }),
              );
          } else if (modal.type === "goal") {
            const row = {
              name: String(f.get("name")).trim(),
              target_amount: positiveAmount(f.get("target_amount")),
              target_date: String(f.get("target_date")) || null,
              color: String(f.get("color")),
            };
            if (id && modal.item!.saved_amount > row.target_amount)
              throw new Error(
                "Target must be at least the amount already saved.",
              );
            if (demo)
              setData((d) => ({
                ...d,
                goals: id
                  ? d.goals.map((g) => (g.id === id ? { ...g, ...row } : g))
                  : [
                      ...d.goals,
                      { ...row, id: crypto.randomUUID(), saved_amount: 0 },
                    ],
              }));
            else if (id)
              await result(supabase!.from("goals").update(row).eq("id", id));
            else
              await result(
                supabase!.from("goals").insert({ ...row, user_id: user!.id }),
              );
          } else if (modal.type === "contribute") {
            const amount = positiveAmount(f.get("amount"));
            if (
              amount + Number(modal.item.saved_amount) >
              Number(modal.item.target_amount)
            )
              throw new Error("This amount exceeds the remaining goal target.");
            if (demo)
              setData((d) => ({
                ...d,
                goals: d.goals.map((g) =>
                  g.id === id
                    ? { ...g, saved_amount: g.saved_amount + amount }
                    : g,
                ),
              }));
            else
              await result(
                supabase!.rpc("contribute_goal", {
                  p_goal: id,
                  p_amount: amount,
                }),
              );
          } else if (modal.type === "transfer") {
            const from = String(f.get("from_wallet")),
              to = String(f.get("to_wallet")),
              amount = positiveAmount(f.get("amount")),
              date = String(f.get("occurred_on"));
            if (from === to) throw new Error("Choose two different wallets.");
            if (
              !data.wallets.some((w) => w.id === from) ||
              !data.wallets.some((w) => w.id === to)
            )
              throw new Error("Choose two of your wallets.");
            if (demo) {
              const transfer = crypto.randomUUID();
              setData((d) => ({
                ...d,
                transactions: [
                  ...d.transactions,
                  ...[
                    [-1, from],
                    [1, to],
                  ].map(([direction, wallet]) => ({
                    id: crypto.randomUUID(),
                    wallet_id: String(wallet),
                    kind: "transfer" as const,
                    amount,
                    category: "Transfer",
                    merchant: "Wallet transfer",
                    note: "",
                    occurred_on: date,
                    transfer_id: transfer,
                    direction: Number(direction),
                  })),
                ],
              }));
            } else
              await result(
                supabase!.rpc("transfer_between_wallets", {
                  p_from: from,
                  p_to: to,
                  p_amount: amount,
                  p_date: date,
                }),
              );
          }
        },
        modal.type === "transaction" && modal.receipt
          ? "Receipt added to your transactions."
          : "Saved.",
      );
      if (success) setModal(null);
    } catch (e) {
      setFormError((e as Error).message);
    }
  }
  function remove(
    type: "transactions" | "wallets" | "goals",
    id: string,
    transfer?: string | null,
  ) {
    setConfirm({
      title: transfer
        ? "Delete this transfer?"
        : "Delete this " +
          (type === "transactions"
            ? "transaction"
            : type === "wallets"
              ? "wallet"
              : "goal") +
          "?",
      description:
        type === "wallets"
          ? "Only wallets without transactions can be deleted."
          : transfer
            ? "Both sides of this transfer will be removed."
            : "This cannot be undone.",
      run: async () => {
        const ok = await mutate(async () => {
          if (
            type === "wallets" &&
            data.transactions.some((t) => t.wallet_id === id)
          )
            throw new Error(
              "This wallet has transactions. Keep it to preserve your history.",
            );
          if (demo)
            setData((d) => ({
              ...d,
              [type]: d[type].filter((r) =>
                transfer
                  ? (r as Transaction).transfer_id !== transfer
                  : r.id !== id,
              ),
            }));
          else if (transfer)
            await result(
              supabase!.rpc("delete_transfer", { p_transfer: transfer }),
            );
          else await result(supabase!.from(type).delete().eq("id", id));
        }, "Deleted.");
        if (ok) setConfirm(null);
      },
    });
  }
  async function dismiss(r: Receipt) {
    await mutate(async () => {
      if (demo)
        setData((d) => ({
          ...d,
          inbox: d.inbox.map((x) =>
            x.id === r.id ? { ...x, status: "dismissed" } : x,
          ),
        }));
      else
        await result(
          supabase!
            .from("email_receipts")
            .update({ status: "dismissed" })
            .eq("id", r.id),
        );
    }, "Receipt dismissed.");
  }
  useEffect(() => {
    const context = (
      document as unknown as {
        modelContext?: {
          registerTool: (tool: unknown, options: unknown) => Promise<void>;
        };
      }
    ).modelContext;
    if (!context || (!user && !demo)) return;
    const lifecycle = new AbortController();
    const allowed: Page[] = [
      "Overview",
      "Transactions",
      "Wallets",
      "Goals",
      "Email inbox",
      "Settings",
    ];
    try {
      Promise.resolve(
        context.registerTool(
          {
            name: "navigate_moneta",
            title: "Open a Moneta screen",
            description:
              "Open an existing Moneta screen without changing financial records.",
            inputSchema: {
              type: "object",
              properties: { screen: { type: "string", enum: allowed } },
              required: ["screen"],
              additionalProperties: false,
            },
            annotations: { readOnlyHint: true, untrustedContentHint: false },
            execute: (input: unknown) => {
              const screen = (input as { screen?: Page })?.screen;
              if (!screen || !allowed.includes(screen))
                throw new Error("Invalid screen");
              setPage(screen);
              return { screen };
            },
          },
          { signal: lifecycle.signal },
        ),
      ).catch(() => {});
    } catch {}
    return () => lifecycle.abort();
  }, [user?.id, demo]);
  const totals = monthlyTotals(data.transactions, month);
  const balance = data.wallets.reduce(
    (n, w) => n + walletBalance(w, data.transactions),
    0,
  );
  const pending = data.inbox.filter((r) => r.status === "pending");
  const goalSaved = data.goals.reduce((n, g) => n + Number(g.saved_amount), 0);
  const filtered = totals.rows.filter(
    (t) =>
      (filter === "all" || t.kind === filter) &&
      (walletFilter === "all" || t.wallet_id === walletFilter) &&
      (!query ||
        (t.merchant + " " + t.category + " " + t.note)
          .toLowerCase()
          .includes(query.toLowerCase())),
  );
  const expenseGroups = [
    ...categories,
    "Salary",
    "Freelance",
    "Refund",
    "Other income",
  ]
    .map((name, i) => ({
      name,
      value: totals.rows
        .filter((t) => t.kind === "expense" && t.category === name)
        .reduce((n, t) => n + Number(t.amount), 0),
      color: [
        colors[1],
        colors[0],
        colors[2],
        colors[3],
        "#EEAB70",
        "#7CB2EA",
        "#D2CBDD",
        "#8E949A",
      ][i % 8],
    }))
    .filter((c) => c.value > 0)
    .sort((a, b) => b.value - a.value);
  const daily = Array.from(
    {
      length: new Date(
        Number(month.slice(0, 4)),
        Number(month.slice(5, 7)),
        0,
      ).getDate(),
    },
    (_, i) => {
      const date = month + "-" + String(i + 1).padStart(2, "0");
      const rows = totals.rows.filter((t) => t.occurred_on === date);
      return {
        day: String(i + 1).padStart(2, "0"),
        income: rows
          .filter((t) => t.kind === "income")
          .reduce((n, t) => n + Number(t.amount), 0),
        expense: rows
          .filter((t) => t.kind === "expense")
          .reduce((n, t) => n + Number(t.amount), 0),
      };
    },
  );
  const display =
    data.profile?.display_name || user?.email?.split("@")[0] || "there";
  const inbound =
    receivingDomain && data.profile && !demo
      ? `receipts+${data.profile.inbound_token}@${receivingDomain}`
      : "";
  function changeMonth(step: number) {
    const [y, m] = month.split("-").map(Number);
    const date = new Date(Date.UTC(y, m - 1 + step, 1));
    setMonth(date.toISOString().slice(0, 7));
  }
  const walletOptions = data.wallets.map((w) => ({
    value: w.id,
    label: w.name,
  }));
  function TransactionList({ rows }: { rows: Transaction[] }) {
    return rows.length ? (
      <div className="transaction-list">
        {rows.map((t) => {
          const Icon =
            t.kind === "income"
              ? ArrowDownLeft
              : t.kind === "transfer"
                ? ArrowLeftRight
                : categoryIcons[t.category] || CircleDollarSign;
          const wallet = data.wallets.find((w) => w.id === t.wallet_id);
          return (
            <div key={t.id} className="transaction-row">
              <div className={"transaction-icon " + t.kind}>
                <Icon size={19} />
              </div>
              <div className="transaction-main">
                <strong>{t.merchant}</strong>
                <span>
                  {t.category} <span className="separator">·</span>{" "}
                  {wallet?.name}
                </span>
              </div>
              <span className="tx-date">
                {new Date(t.occurred_on + "T12:00:00").toLocaleDateString(
                  "en",
                  { day: "numeric", month: "short" },
                )}
              </span>
              <span className={"tx-amount " + t.kind}>
                {t.kind === "income"
                  ? "+"
                  : t.kind === "expense"
                    ? "-"
                    : t.direction === 1
                      ? "+"
                      : "-"}
                {money(Number(t.amount))}
              </span>
              <div className="row-actions">
                {t.kind !== "transfer" && (
                  <button
                    className="icon-button"
                    aria-label={"Edit " + t.merchant}
                    onClick={() => open({ type: "transaction", item: t })}
                  >
                    <Pencil size={15} />
                  </button>
                )}
                <button
                  className="icon-button"
                  aria-label={"Delete " + t.merchant}
                  onClick={() => remove("transactions", t.id, t.transfer_id)}
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    ) : (
      <Empty
        title="No transactions yet"
        description="Add a transaction or review a receipt to see your spending here."
      />
    );
  }
  function WalletCard({ wallet }: { wallet: Wallet }) {
    return (
      <article
        className="wallet-card"
        style={{ "--wallet-color": wallet.color } as React.CSSProperties}
      >
        <div className="wallet-top">
          <span className="wallet-symbol">
            {wallet.kind === "Cash" ? (
              <Banknote size={22} />
            ) : (
              <CreditCard size={22} />
            )}
          </span>
          <span>{wallet.kind}</span>
          <div className="row-actions">
            <button
              className="icon-button"
              aria-label={"Edit " + wallet.name}
              onClick={() => open({ type: "wallet", item: wallet })}
            >
              <Pencil size={16} />
            </button>
            {page === "Wallets" && (
              <button
                className="icon-button"
                aria-label={"Delete " + wallet.name}
                onClick={() => remove("wallets", wallet.id)}
              >
                <Trash2 size={16} />
              </button>
            )}
          </div>
        </div>
        <h3>{wallet.name}</h3>
        <strong className="wallet-balance">
          {money(walletBalance(wallet, data.transactions))}
        </strong>
        <div className="wallet-bottom">
          <span>Available balance</span>
          <span className="wallet-decoration">••••</span>
        </div>
      </article>
    );
  }
  function GoalCard({ goal }: { goal: Goal }) {
    const percent = Math.min(
      100,
      Math.round(
        (Number(goal.saved_amount) / Number(goal.target_amount)) * 100,
      ),
    );
    return (
      <article className="goal-card">
        <div className="goal-top">
          <span className="goal-icon" style={{ color: goal.color }}>
            <Target size={24} />
          </span>
          <div>
            <h3>{goal.name}</h3>
            <span className="muted">
              {goal.target_date
                ? "Target: " +
                  new Date(goal.target_date + "T12:00:00").toLocaleDateString(
                    "en",
                    { month: "short", year: "numeric" },
                  )
                : "One step at a time"}
            </span>
          </div>
          <strong style={{ color: goal.color }}>{percent}%</strong>
        </div>
        <div className="goal-amount">
          <strong>{money(Number(goal.saved_amount))}</strong>
          <span>of {money(Number(goal.target_amount))}</span>
        </div>
        <Progress
          value={percent}
          aria-label={goal.name + " progress"}
          className="goal-progress"
          style={{ "--primary": goal.color } as React.CSSProperties}
        />
        <div className="goal-footer">
          <button
            className="text-button"
            onClick={() => open({ type: "contribute", item: goal })}
            disabled={Number(goal.saved_amount) >= Number(goal.target_amount)}
          >
            <Plus size={15} />
            {Number(goal.saved_amount) >= Number(goal.target_amount)
              ? "Goal reached"
              : "Add savings"}
          </button>
          {page === "Goals" && (
            <div className="row-actions">
              <button
                className="icon-button"
                aria-label={"Edit " + goal.name}
                onClick={() => open({ type: "goal", item: goal })}
              >
                <Pencil size={15} />
              </button>
              <button
                className="icon-button"
                aria-label={"Delete " + goal.name}
                onClick={() => remove("goals", goal.id)}
              >
                <Trash2 size={15} />
              </button>
            </div>
          )}
        </div>
      </article>
    );
  }
  if (!authReady)
    return (
      <div className="loading-screen">
        <Logo />
        <LoaderCircle className="spin" />
        <p>Opening your workspace…</p>
      </div>
    );
  if (!user && !demo)
    return (
      <>
        <Toaster />
        <div className="auth-shell">
          <div className="auth-brand">
            <Logo showDemo />
            <span className="auth-kicker">A LITTLE MORE CLARITY.</span>
            <h1>
              Your money.
              <br />
              Your <span>next move.</span>
            </h1>
            <p>
              Know where it goes.
              <br />
              Make room for what matters.
            </p>
            <div className="auth-mini-card">
              <span>
                <Target size={21} /> Future you
              </span>
              <strong>Starts with today.</strong>
              <div className="auth-track">
                <i />
              </div>
            </div>
          </div>
          <section className="auth-card panel">
            <div className="auth-heading">
              <Mail size={28} />
              <h2>{codeSent ? "Check your inbox" : "Welcome to Moneta"}</h2>
              <p>
                {codeSent
                  ? "Enter the sign-in code sent to " + authEmail + "."
                  : "Sign in with your email. This device will remember you."}
              </p>
            </div>
            {configured ? (
              <form onSubmit={auth}>
                {codeSent ? (
                  <>
                    <label className="field">
                      Sign-in code
                      <input
                        name="code"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        required
                        minLength={6}
                        maxLength={10}
                        autoFocus
                        placeholder="Enter your code"
                      />
                    </label>
                  </>
                ) : (
                  <label className="field">
                    Email address
                    <input
                      name="email"
                      type="email"
                      autoComplete="email"
                      required
                      defaultValue={authEmail}
                      placeholder="you@example.com"
                    />
                  </label>
                )}
                {authError && (
                  <p className="form-error" role="alert">
                    {authError}
                  </p>
                )}
                <button className="primary full" disabled={authBusy}>
                  {authBusy ? (
                    <LoaderCircle className="spin" size={18} />
                  ) : null}
                  {codeSent ? "Verify & sign in" : "Send sign-in code"}
                </button>
                {codeSent && (
                  <button
                    type="button"
                    className="text-button"
                    onClick={() => {
                      setCodeSent(false);
                      setAuthError("");
                    }}
                  >
                    Change email or resend code
                  </button>
                )}
              </form>
            ) : (
              <div className="setup-note">
                Connect Supabase using the included deployment guide to enable
                your account and cloud sync.
              </div>
            )}
            <button
              className="secondary full"
              onClick={() => {
                setDemo(true);
                setData(makeDemo());
                setPage("Overview");
              }}
            >
              Explore demo
            </button>
            <p className="auth-footnote">
              Demo data stays in memory and resets when you leave.
            </p>
          </section>
          <button
            className="icon-button auth-theme"
            aria-label="Toggle theme"
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
          >
            {theme === "dark" ? <Sun /> : <Moon />}
          </button>
        </div>
      </>
    );
  return (
    <SidebarProvider>
      <Toaster position="top-center" />
      <Sidebar className="moneta-sidebar" collapsible="none">
        <SidebarHeader>
          <Logo showDemo />
        </SidebarHeader>
        <SidebarContent>
          <div className="nav-caption">WORKSPACE</div>
          <SidebarMenu>
            {nav.map((n) => (
              <SidebarMenuItem key={n.name}>
                <SidebarMenuButton
                  aria-label={n.name}
                  className="nav-item"
                  isActive={page === n.name}
                  onClick={() => setPage(n.name)}
                >
                  <n.icon size={20} />
                  <span>{n.name}</span>
                  {n.name === "Email inbox" && pending.length > 0 && (
                    <b className="nav-count">{pending.length}</b>
                  )}
                </SidebarMenuButton>
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
          <div className="sidebar-note">
            <div className="small-symbol">
              <TrendingUp size={22} />
            </div>
            <h3>
              Small steps.
              <br />
              Bigger possibilities.
            </h3>
            <p>
              {totals.income > 0 && totals.saving > 0
                ? "You have " +
                  money(totals.saving) +
                  " left from this month’s income."
                : "A little awareness goes a long way."}
            </p>
          </div>
        </SidebarContent>
        <SidebarFooter>
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton
                isActive={page === "Settings"}
                onClick={() => setPage("Settings")}
                className="nav-item"
              >
                <Settings size={20} />
                Settings
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
          <button
            className="profile-button"
            onClick={() => setPage("Settings")}
          >
            <span className="avatar">{display.slice(0, 1).toUpperCase()}</span>
            <span>
              <strong>{display}</strong>
              <small>Personal workspace</small>
            </span>
            <Settings size={16} />
          </button>
        </SidebarFooter>
      </Sidebar>
      <main className="workspace">
        <header className="topbar">
          <div className="mobile-brand">
            <Logo showDemo />
          </div>
          <div className="breadcrumb">
            My workspace <span>/</span> <strong>{page}</strong>
          </div>
          <div className="top-actions">
            <span className="sync-label">
              {demo
                ? "Demo workspace"
                : loading
                  ? "Syncing…"
                  : online
                    ? "Cloud connected"
                    : "Offline"}
            </span>
            <button
              className="icon-button"
              aria-label="Refresh data"
              onClick={() =>
                demo
                  ? toast.info("Demo data is stored in memory.")
                  : void reload()
              }
              disabled={loading}
            >
              <RefreshCw size={18} className={loading ? "spin" : ""} />
            </button>
            <button
              className="icon-button"
              aria-label="Toggle theme"
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            >
              {theme === "dark" ? <Sun size={19} /> : <Moon size={19} />}
            </button>
            <span className="avatar">{display.slice(0, 1).toUpperCase()}</span>
          </div>
        </header>
        <div className="page-content">
          {demo && (
            <div className="notice demo-notice">
              <span>
                Demo workspace <span className="separator">·</span> Sample data.
                Changes reset when you leave.
              </span>
              <button className="text-button" onClick={signout}>
                Exit demo <X size={15} />
              </button>
            </div>
          )}
          {!online && (
            <div className="notice">
              You're offline. Reconnect to save changes and sync balances.
            </div>
          )}
          {loadError && (
            <div className="notice error" role="alert">
              <span>{loadError}</span>
              <button onClick={() => void reload()} className="secondary">
                Retry
              </button>
            </div>
          )}
          <div className="page-heading">
            <div>
              <p className="eyebrow">
                {page === "Overview"
                  ? "YOUR MONEY, IN FOCUS"
                  : page === "Goals"
                    ? "MAKE ROOM FOR WHAT MATTERS"
                    : "PERSONAL FINANCE"}
              </p>
              <h1>
                {page === "Overview"
                  ? `Hey ${display},`
                  : page === "Email inbox"
                    ? "Receipt inbox"
                    : page}
              </h1>
              <p className="page-subtitle">
                {page === "Overview"
                  ? "Here’s the big picture. Every little bit counts."
                  : page === "Transactions"
                    ? "A clear view of what came in and what went out."
                    : page === "Wallets"
                      ? "All your balances, in one place."
                      : page === "Goals"
                        ? "Turn someday into a plan."
                        : page === "Email inbox"
                          ? "Less typing. More awareness."
                          : "Make Moneta feel like yours."}
              </p>
            </div>
            <div className="heading-actions">
              {(page === "Overview" || page === "Transactions") && (
                <div className="month-control">
                  <button
                    className="icon-button"
                    aria-label="Previous month"
                    onClick={() => changeMonth(-1)}
                  >
                    <ChevronLeft size={16} />
                  </button>
                  <label className="sr-only" htmlFor="month">
                    Reporting month
                  </label>
                  <input
                    id="month"
                    type="month"
                    min="1900-01"
                    max="2100-12"
                    value={month}
                    onChange={(e) => {
                      if (e.target.value) setMonth(e.target.value);
                    }}
                  />
                  <button
                    className="icon-button"
                    aria-label="Next month"
                    onClick={() => changeMonth(1)}
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>
              )}
              {page === "Overview" || page === "Transactions" ? (
                <Action onClick={() => open({ type: "transaction" })}>
                  Add transaction
                </Action>
              ) : page === "Wallets" ? (
                <Action onClick={() => open({ type: "wallet" })}>
                  Add wallet
                </Action>
              ) : page === "Goals" ? (
                <Action onClick={() => open({ type: "goal" })}>New goal</Action>
              ) : null}
            </div>
          </div>
          {page === "Overview" && (
            <>
              <section className="stats-grid">
                <article className="balance-card">
                  <div className="stat-label">
                    Total balance <WalletIcon size={18} />
                  </div>
                  <strong>{money(balance)}</strong>
                  <span>Across {data.wallets.length} wallets · all time</span>
                  <div className="balance-orbit" aria-hidden="true" />
                </article>
                <article className="panel stat">
                  <div className="stat-label">
                    Income{" "}
                    <span className="stat-icon lime">
                      <ArrowDownLeft size={19} />
                    </span>
                  </div>
                  <strong>{money(totals.income)}</strong>
                  <span>{monthLabel(month)}</span>
                </article>
                <article className="panel stat">
                  <div className="stat-label">
                    Expenses{" "}
                    <span className="stat-icon pink">
                      <ArrowUpRight size={19} />
                    </span>
                  </div>
                  <strong>{money(totals.expense)}</strong>
                  <span>
                    {totals.rows.filter((t) => t.kind === "expense").length}{" "}
                    payments this month
                  </span>
                </article>
                <article className="panel stat">
                  <div className="stat-label">
                    Left to save{" "}
                    <span className="stat-icon cyan">
                      <TrendingUp size={19} />
                    </span>
                  </div>
                  <strong>{money(totals.saving)}</strong>
                  <span>
                    {totals.income > 0
                      ? totals.rate + "% of this month’s income"
                      : "Add income to see your savings rate"}
                  </span>
                </article>
              </section>
              <section className="chart-grid">
                <article className="panel cashflow">
                  <div className="section-title">
                    <div>
                      <h2>Money in & out</h2>
                      <p>{monthLabel(month)}</p>
                    </div>
                    <div className="chart-legend">
                      <span>
                        <i style={{ background: colors[0] }} />
                        Income
                      </span>
                      <span>
                        <i style={{ background: colors[1] }} />
                        Expenses
                      </span>
                    </div>
                  </div>
                  {totals.income || totals.expense ? (
                    <>
                      <ChartContainer
                        config={chartConfig}
                        className="bar-chart"
                      >
                        <BarChart
                          data={daily}
                          margin={{ left: -12, right: 4, top: 12, bottom: 4 }}
                        >
                          <CartesianGrid
                            vertical={false}
                            stroke="var(--border)"
                            strokeDasharray="3 6"
                          />
                          <XAxis
                            dataKey="day"
                            axisLine={false}
                            tickLine={false}
                            interval={5}
                            tick={{
                              fontSize: 12,
                              fill: "var(--muted-foreground)",
                            }}
                          />
                          <YAxis
                            axisLine={false}
                            tickLine={false}
                            tickFormatter={(v) => compactMoney(Number(v))}
                            tick={{
                              fontSize: 12,
                              fill: "var(--muted-foreground)",
                            }}
                          />
                          <Tooltip
                            contentStyle={{
                              background: "var(--popover)",
                              border: "1px solid var(--border)",
                              borderRadius: 12,
                              color: "var(--foreground)",
                            }}
                            formatter={(v) => money(Number(v))}
                            labelFormatter={(v) => "Day " + v}
                            cursor={{ fill: "var(--chart-hover)" }}
                          />
                          <Bar
                            dataKey="income"
                            name="Income"
                            fill={colors[0]}
                            radius={[4, 4, 0, 0]}
                          />
                          <Bar
                            dataKey="expense"
                            name="Expenses"
                            fill={colors[1]}
                            radius={[4, 4, 0, 0]}
                          />
                        </BarChart>
                      </ChartContainer>
                      <p className="chart-footnote">
                        Daily cash flow in IDR. Wallet transfers are excluded.
                      </p>
                    </>
                  ) : (
                    <Empty
                      title="Your month starts here"
                      description="Add your first transaction to see your cash flow."
                    />
                  )}
                </article>
                <article className="panel spending">
                  <div className="section-title">
                    <h2>Where it went</h2>
                    <span className="muted">Expenses</span>
                  </div>
                  {expenseGroups.length ? (
                    <>
                      <div className="donut-wrap">
                        <ChartContainer
                          config={chartConfig}
                          className="donut-chart"
                        >
                          <PieChart>
                            <Pie
                              data={expenseGroups}
                              dataKey="value"
                              nameKey="name"
                              innerRadius="68%"
                              outerRadius="91%"
                              paddingAngle={3}
                              cornerRadius={5}
                              stroke="none"
                            >
                              {expenseGroups.map((c) => (
                                <Cell key={c.name} fill={c.color} />
                              ))}
                            </Pie>
                            <Tooltip
                              formatter={(v) => money(Number(v))}
                              contentStyle={{
                                background: "var(--popover)",
                                borderRadius: 12,
                                border: "1px solid var(--border)",
                                color: "var(--foreground)",
                              }}
                            />
                          </PieChart>
                        </ChartContainer>
                        <div className="donut-label">
                          <span>Total spent</span>
                          <strong>{money(totals.expense)}</strong>
                        </div>
                      </div>
                      <div className="category-legend">
                        {expenseGroups.map((c) => (
                          <div key={c.name}>
                            <span>
                              <i style={{ background: c.color }} />
                              {c.name}
                            </span>
                            <strong>
                              {Math.round((c.value / totals.expense) * 100)}%
                            </strong>
                          </div>
                        ))}
                      </div>
                    </>
                  ) : (
                    <Empty
                      title="Nothing spent yet"
                      description="Your spending categories will appear here."
                    />
                  )}
                </article>
              </section>
              <section className="wallet-section">
                <div className="section-title">
                  <h2>
                    Your wallets{" "}
                    <span className="count-pill">{data.wallets.length}</span>
                  </h2>
                  <button
                    className="text-button"
                    onClick={() => setPage("Wallets")}
                  >
                    Manage wallets <WalletIcon size={16} />
                  </button>
                </div>
                {data.wallets.length ? (
                  <div className="wallet-grid">
                    {data.wallets.map((w) => (
                      <WalletCard key={w.id} wallet={w} />
                    ))}
                  </div>
                ) : (
                  <div className="panel">
                    <Empty
                      title="Give your money a home"
                      description="Add a bank account, e-wallet, or cash wallet."
                      action={
                        <Action onClick={() => open({ type: "wallet" })}>
                          Add wallet
                        </Action>
                      }
                    />
                  </div>
                )}
              </section>
              <section className="bottom-grid">
                <article className="panel">
                  <div className="section-title">
                    <h2>Recent transactions</h2>
                    <button
                      className="text-button"
                      onClick={() => setPage("Transactions")}
                    >
                      View all
                    </button>
                  </div>
                  <TransactionList rows={totals.rows.slice(0, 5)} />
                </article>
                <article className="panel">
                  <div className="section-title">
                    <h2>A little closer</h2>
                    <button
                      className="icon-button"
                      aria-label="New goal"
                      onClick={() => open({ type: "goal" })}
                    >
                      <Plus size={19} />
                    </button>
                  </div>
                  {data.goals.length ? (
                    data.goals
                      .slice(0, 2)
                      .map((g) => <GoalCard key={g.id} goal={g} />)
                  ) : (
                    <Empty
                      title="What are you saving for?"
                      description="Set a goal and track your progress."
                      action={
                        <Action onClick={() => open({ type: "goal" })}>
                          New goal
                        </Action>
                      }
                    />
                  )}
                  <p className="goals-note">
                    Goal savings are earmarked amounts, separate from wallet
                    balances.
                  </p>
                </article>
              </section>
              {pending.length > 0 && (
                <button
                  className="inbox-nudge"
                  onClick={() => setPage("Email inbox")}
                >
                  <span className="inbox-nudge-icon">
                    <Inbox size={22} />
                  </span>
                  <span>
                    <strong>
                      {pending.length} receipt{pending.length > 1 ? "s" : ""}{" "}
                      ready to review
                    </strong>
                    <small>Confirm the details and choose a wallet.</small>
                  </span>
                  <span className="text-button">Review inbox</span>
                </button>
              )}
            </>
          )}
          {page === "Transactions" && (
            <section className="panel">
              <div className="transactions-toolbar">
                <Tabs value={filter} onValueChange={setFilter}>
                  <TabsList className="filter-tabs">
                    <TabsTrigger value="all">All</TabsTrigger>
                    <TabsTrigger value="expense">Expenses</TabsTrigger>
                    <TabsTrigger value="income">Income</TabsTrigger>
                    <TabsTrigger value="transfer">Transfers</TabsTrigger>
                  </TabsList>
                </Tabs>
                <div className="search-field">
                  <Search size={18} />
                  <input
                    aria-label="Search transactions"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search transactions"
                  />
                </div>
                <Select value={walletFilter} onValueChange={setWalletFilter}>
                  <SelectTrigger className="wallet-filter">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All wallets</SelectItem>
                    {walletOptions.map((w) => (
                      <SelectItem key={w.value} value={w.value}>
                        {w.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="section-title">
                <p className="muted">
                  {filtered.length} entries · {monthLabel(month)}
                </p>
                <button
                  className="text-button"
                  disabled={data.wallets.length < 2}
                  onClick={() => open({ type: "transfer" })}
                >
                  <ArrowLeftRight size={16} />
                  Transfer between wallets
                </button>
              </div>
              <TransactionList rows={filtered} />
            </section>
          )}
          {page === "Wallets" && (
            <>
              <div className="panel wallet-summary">
                <div>
                  <span className="muted">All-time total balance</span>
                  <strong>{money(balance)}</strong>
                </div>
                <button
                  className="secondary"
                  disabled={data.wallets.length < 2}
                  onClick={() => open({ type: "transfer" })}
                >
                  <ArrowLeftRight size={18} />
                  Transfer funds
                </button>
              </div>
              <div className="wallet-grid wallet-page-grid">
                {data.wallets.map((w) => (
                  <WalletCard wallet={w} key={w.id} />
                ))}
                <button
                  className="add-wallet"
                  onClick={() => open({ type: "wallet" })}
                >
                  <Plus size={30} />
                  <strong>Add a wallet</strong>
                  <span>Bank, e-wallet, or cash</span>
                </button>
              </div>
              <p className="muted help-note">
                Opening balances plus your transactions determine each balance.
                Transfers move money without changing income or expenses.
              </p>
            </>
          )}
          {page === "Goals" && (
            <>
              <div className="panel goal-summary">
                <Target size={28} />
                <div>
                  <span className="muted">Total earmarked savings</span>
                  <strong>{money(goalSaved)}</strong>
                </div>
                <span className="muted">
                  {
                    data.goals.filter(
                      (g) => Number(g.saved_amount) >= Number(g.target_amount),
                    ).length
                  }{" "}
                  goals reached
                </span>
              </div>
              <div className="goal-grid">
                {data.goals.map((g) => (
                  <div className="panel" key={g.id}>
                    <GoalCard goal={g} />
                  </div>
                ))}
              </div>
              {!data.goals.length && (
                <div className="panel">
                  <Empty
                    title="A goal makes saving personal"
                    description="An emergency fund, a trip, or something just for you."
                    action={
                      <Action onClick={() => open({ type: "goal" })}>
                        New goal
                      </Action>
                    }
                  />
                </div>
              )}
              <p className="muted help-note">
                Track money you have already set aside. Adding goal savings does
                not debit a wallet or create an expense.
              </p>
            </>
          )}
          {page === "Email inbox" && (
            <>
              <section className="panel email-setup">
                <div className="section-title">
                  <h2>
                    <Mail size={22} /> Your receipt address
                  </h2>
                  <span className="pill">Review before saving</span>
                </div>
                {inbound ? (
                  <>
                    <p>
                      Forward payment receipts here, or create a forwarding
                      filter in your email account.
                    </p>
                    <div className="copy-address">
                      <code>{inbound}</code>
                      <button
                        className="secondary"
                        onClick={() =>
                          navigator.clipboard
                            .writeText(inbound)
                            .then(() =>
                              toast.success("Receipt address copied."),
                            )
                            .catch(() =>
                              toast.error("Select the address to copy it."),
                            )
                        }
                      >
                        <Copy size={16} />
                        Copy
                      </button>
                    </div>
                  </>
                ) : (
                  <p>
                    {demo
                      ? "Email imports are simulated in demo mode."
                      : "Email imports become available after the receiving domain and backend webhook are configured."}
                  </p>
                )}
                <p className="muted">
                  Moneta suggests a total from IDR receipts. Check the amount,
                  date, and merchant, then choose a wallet. PDFs and ambiguous
                  receipts need manual entry.
                </p>
              </section>
              <div className="section-title inbox-heading">
                <h2>
                  Needs your review{" "}
                  <span className="count-pill">{pending.length}</span>
                </h2>
                <button
                  className="text-button"
                  onClick={() =>
                    demo
                      ? toast.info("This is a sample receipt.")
                      : void reload()
                  }
                >
                  <RefreshCw size={16} />
                  Refresh
                </button>
              </div>
              {pending.length ? (
                <div className="receipt-grid">
                  {pending.map((r) => (
                    <article className="panel receipt-card" key={r.id}>
                      <div className="section-title">
                        <span className="receipt-symbol">
                          <Mail size={22} />
                        </span>
                        <span className="pill">Needs review</span>
                      </div>
                      <h3>{r.merchant || r.subject}</h3>
                      <strong className="receipt-amount">
                        {r.amount
                          ? money(Number(r.amount))
                          : "Amount needs review"}
                      </strong>
                      <p className="muted">{r.sender}</p>
                      <p>{r.parse_note}</p>
                      <details>
                        <summary>View receipt text</summary>
                        <pre>
                          {r.body_text ||
                            "No text available. Check the original email."}
                        </pre>
                      </details>
                      <div className="receipt-actions">
                        <button
                          className="secondary"
                          disabled={busy}
                          onClick={() => void dismiss(r)}
                        >
                          Dismiss
                        </button>
                        <button
                          className="primary"
                          onClick={() =>
                            open({ type: "transaction", receipt: r })
                          }
                        >
                          <Check size={17} />
                          Review & add
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="panel">
                  <Empty
                    title="Your inbox is clear"
                    description="Forward a receipt and it will appear here for review."
                  />
                </div>
              )}
              <p className="muted help-note">
                {data.inbox.filter((r) => r.status === "approved").length}{" "}
                approved ·{" "}
                {data.inbox.filter((r) => r.status === "dismissed").length}{" "}
                dismissed
              </p>
            </>
          )}
          {page === "Settings" && (
            <div className="settings-grid">
              <section className="panel">
                <div className="section-title">
                  <h2>Profile & appearance</h2>
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void mutate(async () => {
                      const name = displayName.trim();
                      if (!name || name.length > 50)
                        throw new Error("Enter a name up to 50 characters.");
                      if (demo)
                        setData((d) => ({
                          ...d,
                          profile: { ...d.profile!, display_name: name },
                        }));
                      else
                        await result(
                          supabase!
                            .from("profiles")
                            .update({ display_name: name })
                            .eq("id", user!.id),
                        );
                    }, "Profile updated.");
                  }}
                >
                  <label className="field">
                    Display name
                    <input
                      value={displayName || (demo ? "Naufal" : "")}
                      onChange={(e) => setDisplayName(e.target.value)}
                      maxLength={50}
                      required
                    />
                  </label>
                  <button className="primary" disabled={busy}>
                    Save profile
                  </button>
                </form>
                <div className="setting-row">
                  <div>
                    <strong>Dark mode</strong>
                    <p className="muted">Saved on this device</p>
                  </div>
                  <button
                    className="secondary"
                    onClick={() =>
                      setTheme(theme === "dark" ? "light" : "dark")
                    }
                  >
                    {theme === "dark" ? <Moon size={18} /> : <Sun size={18} />}{" "}
                    {theme === "dark" ? "Dark" : "Light"}
                  </button>
                </div>
                <div className="setting-row">
                  <div>
                    <strong>Currency & dates</strong>
                    <p className="muted">IDR · Asia/Jakarta</p>
                  </div>
                  <span className="pill">Rupiah</span>
                </div>
                <div className="setting-row">
                  <div>
                    <strong>{demo ? "Demo account" : user?.email}</strong>
                    <p className="muted">
                      {demo
                        ? "Sample data, no cloud sync"
                        : "You stay signed in on this device"}
                    </p>
                  </div>
                  <button className="secondary" onClick={signout}>
                    <LogOut size={18} />
                    Sign out
                  </button>
                </div>
              </section>
              <section className="panel">
                <div className="section-title">
                  <h2>
                    <Smartphone size={22} /> Moneta on your iPhone
                  </h2>
                </div>
                <p>Open your deployed Moneta URL in Safari.</p>
                <ol className="install-steps">
                  <li>Tap the Share button.</li>
                  <li>
                    Choose <strong>Add to Home Screen</strong>.
                  </li>
                  <li>
                    Keep “Open as Web App” enabled if shown, then tap{" "}
                    <strong>Add</strong>.
                  </li>
                  <li>Open Moneta from the new icon and sign in once there.</li>
                </ol>
                <p className="muted">
                  The home screen app may have a separate sign-in session from
                  Safari. Internet is required to load financial data and save
                  changes.
                </p>
                <div className="settings-email">
                  <Mail size={22} />
                  <div>
                    <h3>Email automation</h3>
                    <p>Forward receipts instead of typing every purchase.</p>
                    <button
                      className="text-button"
                      onClick={() => setPage("Email inbox")}
                    >
                      Open receipt inbox
                    </button>
                  </div>
                </div>
              </section>
            </div>
          )}
          <footer className="workspace-footer">
            <Logo />
            <span>Make your next move count.</span>
          </footer>
        </div>
      </main>
      <nav className="mobile-nav" aria-label="Main navigation">
        {nav.map((n) => (
          <button
            key={n.name}
            aria-current={page === n.name ? "page" : undefined}
            onClick={() => setPage(n.name)}
            className={page === n.name ? "active" : ""}
          >
            <n.icon size={21} />
            <span>
              {n.name === "Email inbox"
                ? "Inbox"
                : n.name === "Transactions"
                  ? "Activity"
                  : n.name}
            </span>
            {n.name === "Email inbox" && pending.length > 0 && (
              <i>{pending.length}</i>
            )}
          </button>
        ))}
      </nav>
      <Dialog
        open={!!modal}
        onOpenChange={(value) => {
          if (!value && !busy) setModal(null);
        }}
      >
        <DialogContent
          className="moneta-dialog"
          onEscapeKeyDown={(e) => {
            if (busy) e.preventDefault();
          }}
          onPointerDownOutside={(e) => {
            if (busy) e.preventDefault();
          }}
        >
          <DialogTitle>
            {modal?.type === "transaction"
              ? modal.receipt
                ? "Review receipt"
                : modal.item
                  ? "Edit transaction"
                  : "Add transaction"
              : modal?.type === "wallet"
                ? modal.item
                  ? "Edit wallet"
                  : "Add wallet"
                : modal?.type === "goal"
                  ? modal.item
                    ? "Edit goal"
                    : "New savings goal"
                  : modal?.type === "contribute"
                    ? "Add savings"
                    : "Transfer between wallets"}
          </DialogTitle>
          <DialogDescription>
            {modal?.type === "contribute"
              ? "Track money you’ve already set aside. This does not change your wallet balances."
              : modal?.type === "transfer"
                ? "Move money between wallets. Your income and expenses stay the same."
                : modal?.type === "transaction" && modal.receipt
                  ? "Check these details, then choose the wallet that paid."
                  : "Amounts are in whole Indonesian rupiah (IDR)."}
          </DialogDescription>
          {modal && (
            <form
              key={
                modal.type + ("item" in modal ? modal.item?.id || "new" : "new")
              }
              onSubmit={save}
              className="entry-form"
            >
              {modal.type === "transaction" && (
                <>
                  <Picker
                    name="kind"
                    label="Type"
                    defaultValue={
                      modal.item?.kind === "income" ? "income" : "expense"
                    }
                    options={
                      modal.receipt
                        ? [{ value: "expense", label: "Expense" }]
                        : [
                            { value: "expense", label: "Expense" },
                            { value: "income", label: "Income" },
                          ]
                    }
                  />
                  <label className="field">
                    Amount (IDR)
                    <input
                      name="amount"
                      type="number"
                      inputMode="numeric"
                      min="1"
                      step="1"
                      max="9000000000000"
                      defaultValue={
                        modal.item?.amount || modal.receipt?.amount || ""
                      }
                      required
                      autoFocus
                      placeholder="e.g. 45000"
                    />
                  </label>
                  <label className="field">
                    Description / merchant
                    <input
                      name="merchant"
                      maxLength={100}
                      defaultValue={
                        modal.item?.merchant || modal.receipt?.merchant || ""
                      }
                      required
                      placeholder="e.g. Lunch at Tuku"
                    />
                  </label>
                  <div className="form-columns">
                    <Picker
                      name="wallet_id"
                      label="Wallet"
                      defaultValue={
                        modal.item?.wallet_id || data.wallets[0]?.id
                      }
                      options={walletOptions}
                    />
                    <Picker
                      name="category"
                      label="Category"
                      defaultValue={modal.item?.category || "Other"}
                      options={[
                        ...categories,
                        "Salary",
                        "Freelance",
                        "Refund",
                        "Other income",
                      ].map((c) => ({ value: c, label: c }))}
                    />
                  </div>
                  {!data.wallets.length && (
                    <p className="form-error">
                      Add a wallet before saving a transaction.{" "}
                      <button
                        type="button"
                        className="text-button"
                        onClick={() => open({ type: "wallet" })}
                      >
                        Add wallet
                      </button>
                    </p>
                  )}
                  <label className="field">
                    Date
                    <input
                      name="occurred_on"
                      type="date"
                      min="1900-01-01"
                      max="2100-12-31"
                      defaultValue={
                        modal.item?.occurred_on ||
                        modal.receipt?.occurred_on ||
                        today()
                      }
                      required
                    />
                  </label>
                  <label className="field">
                    Note (optional)
                    <textarea
                      name="note"
                      maxLength={500}
                      defaultValue={modal.item?.note || ""}
                      rows={2}
                    />
                  </label>
                </>
              )}
              {modal.type === "wallet" && (
                <>
                  <label className="field">
                    Wallet name
                    <input
                      name="name"
                      maxLength={50}
                      defaultValue={modal.item?.name}
                      required
                      autoFocus
                      placeholder="e.g. BCA"
                    />
                  </label>
                  <Picker
                    name="wallet_kind"
                    label="Wallet type"
                    defaultValue={modal.item?.kind || "Bank"}
                    options={["Bank", "E-wallet", "Cash"].map((c) => ({
                      value: c,
                      label: c,
                    }))}
                  />
                  <label className="field">
                    Opening balance (IDR)
                    <input
                      name="opening_balance"
                      type="number"
                      step="1"
                      inputMode="numeric"
                      min="-9000000000000"
                      max="9000000000000"
                      defaultValue={modal.item?.opening_balance ?? 0}
                      required
                    />
                  </label>
                  <p className="muted">
                    Balance before any transactions you enter in Moneta.
                  </p>
                  <Picker
                    name="color"
                    label="Wallet accent"
                    defaultValue={
                      modal.item?.color ||
                      colors[data.wallets.length % colors.length]
                    }
                    options={colors.map((value, i) => ({
                      value,
                      label: ["Moneta yellow", "Pink", "Cyan", "Lilac"][i],
                    }))}
                  />
                </>
              )}
              {modal.type === "goal" && (
                <>
                  <label className="field">
                    What are you saving for?
                    <input
                      name="name"
                      maxLength={80}
                      defaultValue={modal.item?.name}
                      required
                      autoFocus
                      placeholder="e.g. Emergency fund"
                    />
                  </label>
                  <label className="field">
                    Target amount (IDR)
                    <input
                      name="target_amount"
                      type="number"
                      step="1"
                      min="1"
                      max="9000000000000"
                      inputMode="numeric"
                      defaultValue={modal.item?.target_amount}
                      required
                    />
                  </label>
                  <label className="field">
                    Target date (optional)
                    <input
                      name="target_date"
                      type="date"
                      min="1900-01-01"
                      max="2100-12-31"
                      defaultValue={modal.item?.target_date || ""}
                    />
                  </label>
                  <Picker
                    name="color"
                    label="Goal accent"
                    defaultValue={modal.item?.color || colors[0]}
                    options={colors.map((value, i) => ({
                      value,
                      label: ["Moneta yellow", "Pink", "Cyan", "Lilac"][i],
                    }))}
                  />
                </>
              )}
              {modal.type === "contribute" && (
                <>
                  <div className="contribution-summary">
                    <strong>{modal.item.name}</strong>
                    <span>
                      {money(
                        Number(modal.item.target_amount) -
                          Number(modal.item.saved_amount),
                      )}{" "}
                      left to go
                    </span>
                  </div>
                  <label className="field">
                    Amount saved (IDR)
                    <input
                      name="amount"
                      type="number"
                      step="1"
                      min="1"
                      max={
                        Number(modal.item.target_amount) -
                        Number(modal.item.saved_amount)
                      }
                      inputMode="numeric"
                      required
                      autoFocus
                    />
                  </label>
                </>
              )}
              {modal.type === "transfer" && (
                <>
                  <Picker
                    name="from_wallet"
                    label="From"
                    defaultValue={data.wallets[0]?.id}
                    options={walletOptions}
                  />
                  <Picker
                    name="to_wallet"
                    label="To"
                    defaultValue={data.wallets[1]?.id}
                    options={walletOptions}
                  />
                  <label className="field">
                    Amount (IDR)
                    <input
                      name="amount"
                      type="number"
                      step="1"
                      min="1"
                      max="9000000000000"
                      inputMode="numeric"
                      required
                      autoFocus
                    />
                  </label>
                  <label className="field">
                    Date
                    <input
                      name="occurred_on"
                      type="date"
                      min="1900-01-01"
                      max="2100-12-31"
                      required
                      defaultValue={today()}
                    />
                  </label>
                </>
              )}
              {formError && (
                <p className="form-error" role="alert">
                  {formError}
                </p>
              )}
              <div className="form-actions">
                <button
                  type="button"
                  className="secondary"
                  disabled={busy}
                  onClick={() => setModal(null)}
                >
                  Cancel
                </button>
                <button
                  className="primary"
                  disabled={
                    busy ||
                    (modal.type === "transaction" && !data.wallets.length)
                  }
                >
                  {busy ? (
                    <LoaderCircle size={18} className="spin" />
                  ) : (
                    <Check size={18} />
                  )}{" "}
                  {busy
                    ? "Saving…"
                    : modal.type === "transaction" && modal.receipt
                      ? "Approve & add"
                      : "Save"}
                </button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>
      <AlertDialog
        open={!!confirm}
        onOpenChange={(v) => {
          if (!v && !busy) setConfirm(null);
        }}
      >
        <AlertDialogContent className="moneta-dialog">
          <AlertDialogTitle>{confirm?.title}</AlertDialogTitle>
          <AlertDialogDescription>
            {confirm?.description}
          </AlertDialogDescription>
          <AlertDialogFooter>
            <AlertDialogCancel className="secondary" disabled={busy}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              className="danger"
              disabled={busy}
              onClick={(e) => {
                e.preventDefault();
                void confirm?.run();
              }}
            >
              {busy ? "Deleting…" : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </SidebarProvider>
  );
}
