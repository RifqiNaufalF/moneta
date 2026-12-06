// DOM-only interaction verification; this does not assert browser rendering.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { JSDOM } from "jsdom";

test("demo wallet, expense, goal, receipt review, theme, and sign-out flows", async () => {
  const dir = await mkdtemp(join(process.cwd(), ".ui-test-"));
  const { build } = createRequire(import.meta.resolve("vinext"))("esbuild");
  const dom = new JSDOM(
    '<!doctype html><html><body><div id="root"></div></body></html>',
    { url: "https://moneta.example.com", pretendToBeVisual: true },
  );
  const originals = new Map();
  const set = (key, value) => {
    originals.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
    Object.defineProperty(globalThis, key, {
      value,
      configurable: true,
      writable: true,
    });
  };
  for (const key of [
    "window",
    "document",
    "navigator",
    "HTMLElement",
    "HTMLFormElement",
    "HTMLButtonElement",
    "Document",
    "DocumentFragment",
    "ShadowRoot",
    "HTMLInputElement",
    "HTMLSelectElement",
    "HTMLTextAreaElement",
    "Node",
    "Element",
    "MutationObserver",
    "Event",
    "CustomEvent",
    "MouseEvent",
    "KeyboardEvent",
    "FormData",
    "getComputedStyle",
  ])
    set(
      key,
      typeof dom.window[key] === "function" && key === "getComputedStyle"
        ? dom.window[key].bind(dom.window)
        : dom.window[key],
    );
  set("localStorage", dom.window.localStorage);
  set(
    "requestAnimationFrame",
    dom.window.requestAnimationFrame.bind(dom.window),
  );
  set("cancelAnimationFrame", dom.window.cancelAnimationFrame.bind(dom.window));
  set("IS_REACT_ACT_ENVIRONMENT", true);
  const match = () => ({
    matches: false,
    addListener() {},
    removeListener() {},
    addEventListener() {},
    removeEventListener() {},
  });
  dom.window.matchMedia = match;
  set("matchMedia", match);
  class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  set("ResizeObserver", ResizeObserver);
  dom.window.ResizeObserver = ResizeObserver;
  dom.window.HTMLElement.prototype.getBoundingClientRect = function () {
    return {
      width: 640,
      height: 240,
      top: 0,
      left: 0,
      right: 640,
      bottom: 240,
      x: 0,
      y: 0,
      toJSON() {
        return {};
      },
    };
  };
  dom.window.HTMLElement.prototype.scrollIntoView = function () {};
  dom.window.HTMLElement.prototype.hasPointerCapture = () => false;
  let root;
  try {
    await build({
      entryPoints: ["app/page.tsx"],
      outfile: join(dir, "page.mjs"),
      bundle: true,
      platform: "node",
      format: "esm",
      packages: "external",
      jsx: "automatic",
      alias: { "@": process.cwd() },
      define: {
        "process.env.NEXT_PUBLIC_SUPABASE_URL": "undefined",
        "process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY": "undefined",
        "process.env.NEXT_PUBLIC_RECEIVING_DOMAIN": "undefined",
      },
      logLevel: "silent",
    });
    const { default: Moneta } = await import(
      pathToFileURL(join(dir, "page.mjs")).href
    );
    const React = await import("react");
    const { createRoot } = await import("react-dom/client");
    const { act } = React;
    root = createRoot(document.getElementById("root"));
    await act(async () => {
      root.render(React.createElement(Moneta));
    });
    const buttons = () => [...document.querySelectorAll("button")];
    const find = (text) => {
      const button = buttons().find(
        (b) =>
          b.textContent.trim() === text ||
          b.getAttribute("aria-label") === text,
      );
      assert.ok(button, "Button exists: " + text);
      return button;
    };
    const click = async (button) =>
      act(async () => {
        button.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      });
    const input = (name, value) => {
      const el = document.querySelector(`[name="${name}"]`);
      assert.ok(el, "Input exists: " + name);
      el.value = value;
    };
    const submit = async () =>
      act(async () => {
        document
          .querySelector('[role="dialog"] form')
          .dispatchEvent(
            new Event("submit", { bubbles: true, cancelable: true }),
          );
      });
    await click(find("Explore demo"));
    assert.match(document.body.textContent, /Selamat (pagi|siang|sore|malam), Naufal/);
    await click(find("Wallets"));
    await click(find("Add wallet"));
    input("name", "Test wallet");
    input("opening_balance", "100000");
    await submit();
    assert.match(document.body.textContent, /Test wallet/);
    await click(find("Transactions"));
    await click(find("Add transaction"));
    input("amount", "10,000.00");
    input("merchant", "Test purchase");
    await submit();
    assert.match(document.body.textContent, /Test purchase/);
    await click(find("Goals"));
    await click(find("New goal"));
    input("name", "Test goal");
    input("target_amount", "1000000");
    await submit();
    assert.match(document.body.textContent, /Test goal/);
    const goalPanel = [...document.querySelectorAll('.goal-grid .panel')].find(p => p.textContent.includes('Test goal'));
    await click([...goalPanel.querySelectorAll('button')].find(b => b.textContent.includes('Add savings')));
    input('amount','200000'); await submit();
    assert.match(goalPanel.textContent,/20%/);
    await click(find('Transactions'));
    await click(find('Transfer between wallets')); input('amount','25000'); await submit();
    assert.match(document.body.textContent,/Wallet transfer/);
    await click(find("Email inbox"));
    await click(find("Review & add"));
    await submit();
    assert.match(document.body.textContent, /Your inbox is clear/);
    assert.match(document.body.textContent, /1 approved/);
    await click(find("Transactions"));
    assert.match(document.body.textContent, /Tokopedia/);
    await click(document.querySelector('[aria-label="Toggle theme"]'));
    assert.ok(document.documentElement.classList.contains("dark"));
    await click(find("Exit demo"));
    assert.match(document.body.textContent, /Welcome to Moneta/);
    assert.doesNotMatch(document.body.textContent, /Test purchase/);
  } finally {
    if (root) {
      const { act } = await import("react");
      await act(async () => root.unmount());
    }
    dom.window.close();
    for (const [key, descriptor] of originals) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
    await rm(dir, { recursive: true, force: true });
  }
});
