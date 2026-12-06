"use client";
import { useState, useEffect } from "react";
import {
  CalendarDays,
  Wallet,
  CreditCard,
  Banknote,
  Smartphone,
  Landmark,
  PiggyBank,
  Briefcase,
  Coins,
} from "lucide-react";
import { Popover, DropdownMenu } from "radix-ui";
import { DayPicker } from "react-day-picker";
import { id } from "react-day-picker/locale";
import { parseInputAmount } from "@/lib/moneta/amount-input";

export const walletIcons = {
  card: CreditCard,
  cash: Banknote,
  phone: Smartphone,
  bank: Landmark,
  wallet: Wallet,
  savings: PiggyBank,
  work: Briefcase,
  coins: Coins,
};
export const fallbackIcon = (kind: string) =>
  kind === "Cash" ? "cash" : kind === "E-wallet" ? "phone" : "card";
export const walletColors: Record<string, string> = {
  "#E3F54C": "Lime",
  "#FF72AD": "Pink",
  "#39FFF3": "Cyan",
  "#A897F2": "Lilac",
  "#60A5FA": "Blue",
  "#34D399": "Mint",
  "#FB923C": "Orange",
  "#FB7185": "Rose",
};
export function WalletStyle({ icon, color }: { icon: string; color: string }) {
  return (
    <>
      {[
        ["icon", "Wallet icon", Object.keys(walletIcons)],
        ["color", "Wallet accent", Object.keys(walletColors)],
      ].map(([name, title, values]) => (
        <fieldset className="style-options" key={String(name)}>
          <legend>{title}</legend>
          {(values as string[]).map((v) => {
            const Icon =
              name === "icon"
                ? walletIcons[v as keyof typeof walletIcons]
                : undefined;
            const label = Icon ? v : walletColors[v];
            return (
              <label key={v} title={label}>
                <input
                  type="radio"
                  name={String(name)}
                  value={v}
                  defaultChecked={v === (Icon ? icon : color)}
                  aria-label={label}
                />
                <span style={Icon ? undefined : { background: v }}>
                  {Icon ? <Icon size={19} /> : null}
                </span>
              </label>
            );
          })}
        </fieldset>
      ))}
    </>
  );
}
export function Greeting({ name }: { name: string }) {
  const [hour, set] = useState<number | null>(null);
  useEffect(() => {
    const update = () => set(new Date().getHours());
    update();
    const timer = window.setInterval(update, 30000);
    window.addEventListener("focus", update);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", update);
    };
  }, []);
  return (
    <>
      {hour === null
        ? "Halo"
        : hour >= 4 && hour < 11
          ? "Selamat pagi"
          : hour >= 11 && hour < 15
            ? "Selamat siang"
            : hour >= 15 && hour < 18
              ? "Selamat sore"
              : "Selamat malam"}
      , {name}
    </>
  );
}
export function AmountInput({
  name,
  initial,
  autoFocus = false,
}: {
  name: string;
  initial?: string | number | null;
  autoFocus?: boolean;
}) {
  const format = (n: number) => n.toLocaleString("id-ID");
  return (
    <span className="amount-field">
      <b>IDR</b>
      <input
        type="text"
        inputMode={name === "opening_balance" ? "text" : "numeric"}
        name={name}
        required={name !== "opening_balance"}
        autoFocus={autoFocus}
        placeholder="0"
        onFocus={(e) => { if (e.currentTarget.value === "0") e.currentTarget.select(); }}
        onBeforeInput={(e) => {
          const data = (e as unknown as { data?: string }).data;
          if (
            data &&
            !/^\d+$/.test(data) &&
            !(data === "-" && name === "opening_balance")
          )
            e.preventDefault();
        }}
        defaultValue={
          initial == null || initial === "" || (name === "opening_balance" && Number(initial) === 0) ? "" : format(Number(initial))
        }
        onPaste={(e) => {
          e.preventDefault();
          const el = e.currentTarget;
          const raw = e.clipboardData.getData("text");
          try {
            el.value = format(parseInputAmount(raw));
            el.setCustomValidity("");
          } catch {
            el.value = raw;
            el.setCustomValidity("Gunakan nominal rupiah bulat.");
            el.reportValidity();
          }
        }}
        onChange={(e) => {
          const el = e.currentTarget;
          const pos = el.selectionStart ?? el.value.length;
          const before = el.value.slice(0, pos).replace(/\D/g, "").length;
          el.setCustomValidity("");
          if (!/^-?[\d.]*$/.test(el.value) || el.value.length > 21) return;
          const native = e.nativeEvent as InputEvent;
          if (native.data && /\D/.test(native.data) && native.data !== "-") {
            el.setCustomValidity("Ketik angka tanpa pemisah.");
            return;
          }
          const raw = el.value.replaceAll(".", "");
          if (!raw || raw === "-") return;
          const n = Number(raw);
          if (!Number.isSafeInteger(n)) return;
          el.value = format(n);
          let i = el.value.startsWith("-") ? 1 : 0,
            count = 0;
          while (i < el.value.length && count < before) {
            if (/\d/.test(el.value[i])) count++;
            i++;
          }
          el.setSelectionRange(i, i);
        }}
      />
    </span>
  );
}
export function AccountMenu({
  name,
  email,
  settings,
  logout,
}: {
  name: string;
  email: string;
  settings: () => void;
  logout: () => void;
}) {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger className="avatar" aria-label="Account menu">
        {name.slice(0, 1).toUpperCase()}
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          className="mon-pop account-pop"
          align="end"
          sideOffset={8}
        >
          <DropdownMenu.Label>
            <strong>{name}</strong>
            <small>{email}</small>
          </DropdownMenu.Label>
          <DropdownMenu.Item onSelect={settings}>Settings</DropdownMenu.Item>
          <DropdownMenu.Item onSelect={logout}>Log out</DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
const pad = (n: number) => String(n).padStart(2, "0");
const monthName = (n: number, long = false) =>
  new Intl.DateTimeFormat("id-ID", { month: long ? "long" : "short" }).format(
    new Date(2020, n, 1),
  );
export function CalendarField({
  name,
  initial = "",
  onMonth,
}: {
  name: string;
  initial?: string;
  onMonth?: (s: string) => void;
}) {
  const [open, setOpen] = useState(false),
    [stored, setStored] = useState(initial),
    [year, setYear] = useState(2026);
  const value = onMonth ? initial : stored;
  const date = value
    ? new Date(value + (onMonth ? "-01" : "") + "T12:00:00")
    : undefined;
  const pick = (s: string) => {
    setStored(s);
    onMonth?.(s);
    setOpen(false);
  };
  const years = Array.from({ length: 201 }, (_, i) => 1900 + i);
  return (
    <>
      <input type="hidden" name={name} value={value} />
      <Popover.Root
        open={open}
        onOpenChange={(v) => {
          setOpen(v);
          if (v) setYear(date?.getFullYear() ?? new Date().getFullYear());
        }}
      >
        <Popover.Trigger
          type="button"
          className="calendar-trigger"
          aria-label={
            onMonth
              ? "Reporting month"
              : name === "target_date"
                ? "Target date"
                : "Date"
          }
        >
          <CalendarDays size={16} />
          {date
            ? date.toLocaleDateString("id-ID", {
                day: onMonth ? undefined : "numeric",
                month: "long",
                year: "numeric",
              })
            : "Pilih tanggal"}
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content
            aria-label={onMonth ? "Pilih bulan" : "Pilih tanggal"}
            className="mon-pop calendar-pop"
            sideOffset={6}
            collisionPadding={10}
          >
            {onMonth ? (
              <>
                <select
                  aria-label="Tahun"
                  value={year}
                  onChange={(e) => setYear(Number(e.target.value))}
                >
                  {years.map((y) => (
                    <option key={y}>{y}</option>
                  ))}
                </select>
                <div className="month-grid">
                  {Array.from({ length: 12 }, (_, i) => {
                    const key = year + "-" + pad(i + 1);
                    return (
                      <button
                        type="button"
                        key={key}
                        aria-pressed={value === key}
                        onClick={() => pick(key)}
                      >
                        {monthName(i)}
                      </button>
                    );
                  })}
                </div>
              </>
            ) : (
              <>
                <DayPicker
                  mode="single"
                  locale={id}
                  captionLayout="dropdown"
                  startMonth={new Date(1900, 0)}
                  endMonth={new Date(2100, 11)}
                  defaultMonth={date}
                  selected={date}
                  onSelect={(d) => {
                    if (d)
                      pick(
                        d.getFullYear() +
                          "-" +
                          pad(d.getMonth() + 1) +
                          "-" +
                          pad(d.getDate()),
                      );
                  }}
                />
                {name === "target_date" && (
                  <button type="button" onClick={() => pick("")}>
                    Hapus tanggal
                  </button>
                )}
              </>
            )}
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    </>
  );
}
