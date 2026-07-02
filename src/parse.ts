export type Include = {
  name: string;
  raw: string;
  start: number;
  end: number;
};

const INCLUDE_RE = /@include\(\s*([A-Za-z0-9._/-]+)\s*\)/g;

export function findIncludes(text: string): Include[] {
  const found: Include[] = [];
  INCLUDE_RE.lastIndex = 0;
  let match: RegExpExecArray | null = INCLUDE_RE.exec(text);
  while (match !== null) {
    found.push({
      name: match[1],
      raw: match[0],
      start: match.index,
      end: match.index + match[0].length,
    });
    match = INCLUDE_RE.exec(text);
  }
  return found;
}

export function countIncludes(text: string): number {
  return findIncludes(text).length;
}
