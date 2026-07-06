import { writeFileSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import { BundleError, bundleFile } from "./bundle.ts";

type CliOptions = {
  entry: string;
  partials: string;
  out: string | null;
  depth: number;
  strict: boolean;
  list: boolean;
};

const USAGE =
  "usage: pbundle <entry.md> --partials <dir> [--out <file>] [--depth <n>] [--lenient] [--list]";

export function parseArgs(argv: string[]): CliOptions {
  const options: CliOptions = {
    entry: "",
    partials: "",
    out: null,
    depth: 8,
    strict: true,
    list: false,
  };
  const positional: string[] = [];
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--partials" || arg === "--out") {
      const value = argv[i + 1];
      if (value === undefined) {
        throw new BundleError("bad_args", `${arg} needs a value`);
      }
      if (arg === "--partials") {
        options.partials = value;
      } else {
        options.out = value;
      }
      i += 1;
    } else if (arg === "--depth") {
      const value = Number.parseInt(argv[i + 1] ?? "", 10);
      if (!Number.isInteger(value) || value < 1) {
        throw new BundleError("bad_args", "--depth needs a positive integer");
      }
      options.depth = value;
      i += 1;
    } else if (arg === "--lenient") {
      options.strict = false;
    } else if (arg === "--list") {
      options.list = true;
    } else if (arg === "--help" || arg === "-h") {
      throw new BundleError("help", USAGE);
    } else if (arg.startsWith("-")) {
      throw new BundleError("bad_args", `unknown flag: ${arg}`);
    } else {
      positional.push(arg);
    }
  }
  if (positional.length !== 1) {
    throw new BundleError("bad_args", "expected exactly one entry file");
  }
  if (options.partials.length === 0) {
    throw new BundleError("bad_args", "--partials is required");
  }
  options.entry = positional[0];
  return options;
}

export function run(
  argv: string[],
  stdout: (text: string) => void,
  stderr: (text: string) => void,
): number {
  try {
    const options = parseArgs(argv);
    const result = bundleFile(options.entry, {
      partialsDir: options.partials,
      maxDepth: options.depth,
      strict: options.strict,
    });
    if (options.list) {
      for (const name of result.partials) {
        stderr(`${name}\n`);
      }
    }
    for (const warning of result.warnings) {
      stderr(`pbundle: ${warning}\n`);
    }
    if (options.out === null) {
      stdout(result.content);
    } else {
      writeFileSync(path.resolve(options.out), result.content, "utf8");
    }
    return 0;
  } catch (error) {
    if (error instanceof BundleError && error.code === "help") {
      stdout(`${error.message}\n`);
      return 0;
    }
    if (error instanceof BundleError) {
      stderr(`pbundle: ${error.message}\n`);
      return error.code === "bad_args" ? 2 : 1;
    }
    stderr("pbundle: unexpected failure\n");
    return 1;
  }
}

process.exitCode = run(
  process.argv.slice(2),
  (text) => {
    process.stdout.write(text);
  },
  (text) => {
    process.stderr.write(text);
  },
);
