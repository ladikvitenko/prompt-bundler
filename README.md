# prompt-bundler

Flatten a prompt template and its partials into one file you can paste into a model call.

```console
$ pbundle main.md --partials partials/
You are a release notes writer for a small backup tool.

Audience: developers who run nightly snapshots.
Tone: plain, no marketing.

Write five bullets from the diff below.
```

The entry file for that run:

```markdown
@include(shared/persona.md)

Write five bullets from the diff below.
```

## How it works

1. Read the entry file.
2. Replace every `@include(path)` with the contents of `partials/path`.
3. Repeat on the inlined text, so a partial can pull in other partials.
4. Write the flattened result to stdout, or to `--out`.

Includes always resolve against `--partials`, never against the file doing the
including. Anything that escapes that directory is an error.

## Options

| Flag | Default | Meaning |
| --- | --- | --- |
| `--partials <dir>` | required | Root directory for includes. |
| `--out <file>` | stdout | Write the bundle to a file. |
| `--depth <n>` | `8` | Maximum include nesting. |
| `--lenient` | off | Drop missing partials instead of failing. |
| `--list` | off | Print the include order to stderr. |

Exit codes: `0` bundled, `1` bundle error, `2` bad arguments.

## Output

Errors go to stderr with a stable code:

```console
$ pbundle main.md --partials partials/
pbundle: missing partial: shared/audience.md
$ echo $?
1
```

`--list` keeps stdout clean for redirects:

```console
$ pbundle main.md --partials partials/ --list > bundle.md
shared/persona.md
shared/audience.md
```

## Layout

```text
src/parse.ts    find include directives
src/bundle.ts   resolve and inline partials
src/cli.ts      flags, output, exit codes
tests/          node:test suites
```

## Development

```console
node --experimental-strip-types --test tests/*.test.ts
```

Node 22 and the standard library only; there is nothing to install.

## Caveats

- Cycle detection tracks the current include stack, so a partial may appear twice.
- `--lenient` still fails on cycles and paths that escape `--partials`.
- Partials are read whole into memory.

Source: https://github.com/ladikvitenko/prompt-bundler - MIT
