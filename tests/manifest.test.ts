import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { bundleText } from "../src/bundle.ts";

function seed(): string {
  const root = mkdtempSync(path.join(tmpdir(), "pbundle-manifest-"));
  mkdirSync(path.join(root, "partials", "nested"), { recursive: true });
  writeFileSync(path.join(root, "partials", "top.md"), "@include(nested/leaf.md)\n");
  writeFileSync(path.join(root, "partials", "nested", "leaf.md"), "leaf\n");
  writeFileSync(path.join(root, "partials", "tail.md"), "tail\n");
  return path.join(root, "partials");
}

test("manifest lists partials depth first", () => {
  const partialsDir = seed();
  const result = bundleText("@include(top.md)\n@include(tail.md)\n", { partialsDir });
  assert.deepEqual(result.partials, ["top.md", "nested/leaf.md", "tail.md"]);
});

test("manifest repeats a partial included twice", () => {
  const partialsDir = seed();
  const result = bundleText("@include(tail.md)\n@include(tail.md)\n", { partialsDir });
  assert.deepEqual(result.partials, ["tail.md", "tail.md"]);
});
