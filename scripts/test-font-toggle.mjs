import assert from "node:assert/strict";
import { DEFAULT_QUICK_FONTS, normalizeQuickFonts, quickFontCycle, resolveQuickFont, nextQuickFont, chineseFontStack } from "../src/lib/chineseFonts.ts";

assert.deepEqual(normalizeQuickFonts(undefined), DEFAULT_QUICK_FONTS);
assert.deepEqual(normalizeQuickFonts([]), []);
assert.deepEqual(normalizeQuickFonts(["jason1", "unknown", "jason8", "jason1", null]), ["jason1", "jason8"]);
assert.deepEqual(quickFontCycle("default", DEFAULT_QUICK_FONTS), ["normal", "longcang", "kuangcao"]);
const selected = ["jason1", "jason8", "default"];
assert.deepEqual(quickFontCycle("default", selected), ["normal", "jason1", "jason8"]);
assert.equal(nextQuickFont("normal", "default", selected), "jason1");
assert.equal(nextQuickFont("jason1", "default", selected), "jason8");
assert.equal(nextQuickFont("jason8", "default", selected), "normal");
assert.equal(nextQuickFont("normal", "default", []), "normal");
assert.equal(resolveQuickFont("jason1", "default", ["jason8"]), "normal");
assert.equal(resolveQuickFont("jason8", "jason8", selected), "normal");
assert.deepEqual(quickFontCycle("jason1", selected), ["normal", "jason8", "default"]);
assert.match(chineseFontStack("jason1"), /Jason Handwriting 1/);
assert.match(chineseFontStack("jason8"), /Jason Handwriting 8/);
console.log("Font toggle: defaults, selection, cycling, invalid IDs, changing standard and disabling extras passed.");
