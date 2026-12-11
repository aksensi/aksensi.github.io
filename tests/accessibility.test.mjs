import test from "node:test";
import assert from "node:assert/strict";
function lum(hex) {
  const rgb = hex
    .match(/../g)
    .map((n) => parseInt(n, 16) / 255)
    .map((n) => (n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4));
  return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
}
function contrast(a, b) {
  const x = lum(a),
    y = lum(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
for (const [label, a, b] of [
  ["dark body", "f0f3ec", "101714"],
  ["dark muted", "abb8ad", "18211c"],
  ["dark button", "192415", "c6ef86"],
  ["light body", "19271f", "f4f6f1"],
  ["light muted", "536359", "e9eee5"],
  ["light button", "ffffff", "36591d"],
])
  test("Chat token contrast: " + label, () => assert(contrast(a, b) >= 4.5));
