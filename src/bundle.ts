import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { findIncludes } from "./parse.ts";

export type BundleOptions = {
  partialsDir: string;
  maxDepth?: number;
  strict?: boolean;
};

export type BundleResult = {
  content: string;
  partials: string[];
  warnings: string[];
};

export type BundleErrorCode =
  | "read_failed"
  | "missing_partial"
  | "outside_partials"
  | "cycle"
  | "max_depth"
  | "bad_args"
  | "help";

export class BundleError extends Error {
  code: BundleErrorCode;

  constructor(code: BundleErrorCode, message: string) {
    super(message);
    this.name = "BundleError";
    this.code = code;
  }
}

type State = {
  root: string;
  maxDepth: number;
  strict: boolean;
  stack: Set<string>;
  partials: string[];
  warnings: string[];
};

function readText(file: string): string {
  try {
    return readFileSync(file, "utf8");
  } catch {
    throw new BundleError("read_failed", `cannot read ${file}`);
  }
}

function isInside(root: string, target: string): boolean {
  const rel = path.relative(root, target);
  return rel.length > 0 && !rel.startsWith("..") && !path.isAbsolute(rel);
}

function expand(text: string, state: State, depth: number): string {
  const includes = findIncludes(text);
  if (includes.length === 0) return text;

  let out = "";
  let cursor = 0;
  for (const include of includes) {
    out += text.slice(cursor, include.start);
    out += renderInclude(include.name, state, depth);
    cursor = include.end;
  }
  return out + text.slice(cursor);
}

function renderInclude(name: string, state: State, depth: number): string {
  if (depth >= state.maxDepth) {
    throw new BundleError("max_depth", `include depth ${depth} exceeded at ${name}`);
  }
  const target = path.resolve(state.root, name);
  if (!isInside(state.root, target)) {
    throw new BundleError("outside_partials", `include escapes partials dir: ${name}`);
  }
  if (state.stack.has(target)) {
    throw new BundleError("cycle", `cyclic include: ${name}`);
  }
  if (!existsSync(target)) {
    if (state.strict) {
      throw new BundleError("missing_partial", `missing partial: ${name}`);
    }
    state.warnings.push(`missing partial: ${name}`);
    return "";
  }

  state.partials.push(name);
  state.stack.add(target);
  const body = expand(readText(target), state, depth + 1);
  state.stack.delete(target);
  return body;
}

export function bundleText(entryText: string, options: BundleOptions): BundleResult {
  const state: State = {
    root: path.resolve(options.partialsDir),
    maxDepth: options.maxDepth ?? 8,
    strict: options.strict ?? true,
    stack: new Set<string>(),
    partials: [],
    warnings: [],
  };
  const content = expand(entryText, state, 0);
  return { content, partials: state.partials, warnings: state.warnings };
}

export function bundleFile(entryPath: string, options: BundleOptions): BundleResult {
  return bundleText(readText(path.resolve(entryPath)), options);
}
