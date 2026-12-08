import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { resolveNextTheme } from "../src/components/ThemeToggle";

test("resolveNextTheme toggles cleanly between light and dark", () => {
  assert.equal(resolveNextTheme("light"), "dark");
  assert.equal(resolveNextTheme("dark"), "light");
});

test("globals.css configures Tailwind v4 class-based dark variant", () => {
  const css = readFileSync(path.join(process.cwd(), "src", "app", "globals.css"), "utf8");
  assert.ok(css.includes("@custom-variant dark"));
  assert.ok(css.includes(".dark .tws-dark-surface"));
});
