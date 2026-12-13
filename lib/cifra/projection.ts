import type { ParsedLine } from "./parser";

// "Refrão:", "Intro 2x:" sozinhos na linha (mesmo formato do PREFIX_LABEL do parser).
const LABEL_LINE = /^\s*\p{L}[^:]{0,24}:\s*$/u;

/** Projeção: só a letra. Tira acordes, observações, blocos, [..]/{..} e rótulos. */
export function toProjectionLines(lines: ParsedLine[]): ParsedLine[] {
  const result: ParsedLine[] = [];
  for (const l of lines) {
    if (l.isObservacao) continue;
    if (l.chords.length > 0 && !l.lyrics.trim()) continue;
    const lyrics = l.lyrics.replace(/\[[^\]]*\]|\{[^}]*\}/g, "");
    if (l.lyrics.trim() && !lyrics.trim()) continue;
    if (LABEL_LINE.test(lyrics)) continue;
    const blank = !lyrics.trim();
    if (blank && (result.length === 0 || !result[result.length - 1].lyrics.trim())) continue;
    result.push({ lyrics: blank ? "" : lyrics, chords: [] });
  }
  while (result.length && !result[result.length - 1].lyrics) result.pop();
  return result;
}
