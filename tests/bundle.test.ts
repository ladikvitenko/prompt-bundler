import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { BundleError, bundleFile, bundleText } from "../src/bundle.ts";
import { findIncludes } from "../src/parse.ts";

function fixture(): string {
  const root = mkdtempSync(path.join(tmpdir(), "pbundle-"));
  mkdirSync(path.join(root, "partials", "shared"), { recursive: true });
  writeFileSync(path.join(root, "partials", "shared", "persona.md"), "You write release notes.");
  writeFileSync(
    path.join(root, "partials", "shared", "audience.md"),
    "@include(shared/persona.md)\nAudience: operators.\n",
  );
  writeFileSync(
    path.join(root, "main.md"),
    "@include(shared/audience.md)\nWrite five bullets.\n",
  );
  return root;
}

test("finds includes with positions", () => {
  const text = "a @include(one.md) b @include(two/three.md)";
  const includes = findIncludes(text);
  assert.equal(includes.length, 2);
  assert.equal(includes[0].name, "one.md");
  assert.equal(includes[1].name, "two/three.md");
  assert.equal(text.slice(includes[0].start, includes[0].end), "@include(one.md)");
});

test("inlines nested partials in order", () => {
  const root = fixture();
  const result = bundleFile(path.join(root, "main.md"), {
    partialsDir: path.join(root, "partials"),
  });
  assert.equal(
    result.content,
    "You write release notes.\nAudience: operators.\n\nWrite five bullets.\n",
  );
  assert.deepEqual(result.partials, ["shared/audience.md", "shared/persona.md"]);
  assert.deepEqual(result.warnings, []);
});

test("leaves text without includes untouched", () => {
  const result = bundleText("plain prompt\n", { partialsDir: "/tmp" });
  assert.equal(result.content, "plain prompt\n");
  assert.deepEqual(result.partials, []);
});

test("reports missing partials in strict mode", () => {
  assert.throws(
    () => bundleText("@include(gone.md)", { partialsDir: fixture() }),
    (error: unknown) => error instanceof BundleError && error.code === "missing_partial",
  );
});

test("drops missing partials when lenient", () => {
  const result = bundleText("before @include(gone.md) after", {
    partialsDir: fixture(),
    strict: false,
  });
  assert.equal(result.content, "before  after");
  assert.equal(result.warnings.length, 1);
});

test("rejects includes that escape the partials dir", () => {
  assert.throws(
    () => bundleText("@include(../../etc/passwd)", { partialsDir: fixture() }),
    (error: unknown) => error instanceof BundleError && error.code === "outside_partials",
  );
});

test("detects cycles", () => {
  const root = mkdtempSync(path.join(tmpdir(), "pbundle-cycle-"));
  mkdirSync(path.join(root, "partials"), { recursive: true });
  writeFileSync(path.join(root, "partials", "a.md"), "@include(b.md)");
  writeFileSync(path.join(root, "partials", "b.md"), "@include(a.md)");
  assert.throws(
    () => bundleText("@include(a.md)", { partialsDir: path.join(root, "partials") }),
    (error: unknown) => error instanceof BundleError && error.code === "cycle",
  );
});

test("stops at the depth limit", () => {
  const root = mkdtempSync(path.join(tmpdir(), "pbundle-depth-"));
  mkdirSync(path.join(root, "partials"), { recursive: true });
  writeFileSync(path.join(root, "partials", "one.md"), "@include(two.md)");
  writeFileSync(path.join(root, "partials", "two.md"), "@include(three.md)");
  writeFileSync(path.join(root, "partials", "three.md"), "deep\n");
  assert.throws(
    () =>
      bundleText("@include(one.md)", {
        partialsDir: path.join(root, "partials"),
        maxDepth: 2,
      }),
    (error: unknown) => error instanceof BundleError && error.code === "max_depth",
  );
});
