export type ChordToken = { text: string; column: number };
export type BlockKind = "pre-refrao" | "refrao" | "verso" | "ponte" | "interludio";
export type ParsedLine = {
  lyrics: string;
  chords: ChordToken[];
  isObservacao?: boolean;
  /** Observation started with "<" (rendered with an alternate color). */
  observacaoSecundaria?: boolean;
  /** Section the line belongs to, set by the block delimiters (see BLOCK_DEFS). */
  block?: BlockKind;
  /** First line of its block; the renderer shows the block title here. */
  blockStart?: boolean;
};

export const BLOCK_DEFS: readonly { kind: BlockKind; titulo: string; open: string; close: string }[] = [
  { kind: "pre-refrao", titulo: "Pré-Refrão", open: "/*", close: "*/" },
  { kind: "refrao", titulo: "Refrão", open: "/#", close: "#/" },
  { kind: "verso", titulo: "Verso", open: "/&", close: "&/" },
  { kind: "ponte", titulo: "Ponte", open: "/$", close: "$/" },
  { kind: "interludio", titulo: "Interlúdio", open: "/@", close: "@/" },
];

// Repeatable, so combos like m7+, m5+, °7, m4 and 7M(9) also match. "+"/"-" are the
// Brazilian augmented/flat marks (C7+, Bm5+, E7-); "°"/"º" are both used for diminished.
const CHORD_QUALITY =
  "7M|M7|M9|M|maj7|maj9|maj|min7|min9|min|dim7b5|dim7|dim|aug|sus2|sus4|sus|add9|add11|m7b5|m7b9|m9|m7|m6|m11|m13|m|4|5|6|7|9|11|13|2|°|º|\\+|-";

// Optional parenthesized extensions, e.g. F7M(2), G5(9/11), B7(b9), F#7(13-).
const CHORD_EXTENSION = "(\\([0-9#b+\\-/M]+\\))*";

// Slash followed by a digit is an extension, not a bass note: B7/9b, D7/4/9, C#m7/5-, A5+/C#.
const SLASH_EXTENSION = "(\\/[#b]?\\d+[+\\-b]?)*";

const CHORD_TOKEN = new RegExp(
  `^[A-G](#|b)?(${CHORD_QUALITY})*${CHORD_EXTENSION}${SLASH_EXTENSION}(\\/[A-G](#|b)?)?$`
);

const FILLER_TOKEN = /^(\|+|-+|[x×]\d+|\d+[x×]|\(x?\d+[x×]?\)|[()]|%|n\.?c\.?\.?)$/i;
const LABEL_TOKEN = /^(\[[^\]]*\]|\{[^}]*\}|\([^)]*\)|\p{L}[^:]*:)$/u;
// "Intro:", "Solo 2x:", "Interlúdio:" at the start of a chord line.
const PREFIX_LABEL = /^\s*\p{L}[^:]{0,24}:/u;

export function isChordToken(token: string): boolean {
  return CHORD_TOKEN.test(token);
}

function isFillerToken(token: string): boolean {
  return FILLER_TOKEN.test(token);
}

export function isChordLine(line: string): boolean {
  let chordCount = 0;
  for (const { text: token } of extractTokensWithColumns(line)) {
    if (LABEL_TOKEN.test(token)) continue;
    if (isChordToken(token)) {
      chordCount++;
      continue;
    }
    if (isFillerToken(token)) continue;
    return false;
  }
  return chordCount > 0;
}

/**
 * Splits a line into tokens. "[Intro 2x]"/"{Solo}" labels, an "Intro 2x:" prefix and a
 * parenthesized comment like "(entrada da banda)" stay whole; a "(" glued before or ")"
 * glued after a chord becomes its own token so "(C#m7" and "E)" still read as chords,
 * while "F7M(9)" and "(x2)" are untouched.
 */
function extractTokensWithColumns(line: string): ChordToken[] {
  const tokens: ChordToken[] = [];
  const prefix = line.match(PREFIX_LABEL)?.[0];
  if (prefix && !isChordToken(prefix.trim().slice(0, -1))) {
    tokens.push({ text: prefix.trim(), column: prefix.length - prefix.trimStart().length });
    line = " ".repeat(prefix.length) + line.slice(prefix.length);
  }
  for (const m of line.matchAll(/\[[^\]]*\]|\{[^}]*\}|\([^()]*\)|\S+/g)) {
    let text = m[0];
    let column = m.index;
    if (text.startsWith("(") && text.endsWith(")") && text.length > 2 && !isFillerToken(text)) {
      const inner = text.slice(1, -1).trim().split(/\s+/);
      if (inner.some((t) => !isChordToken(t) && !isFillerToken(t))) {
        tokens.push({ text, column });
        continue;
      }
      // Group of chords: split into "(", chords..., ")" keeping columns.
      tokens.push({ text: "(", column });
      for (const c of text.slice(1, -1).matchAll(/\S+/g)) tokens.push({ text: c[0], column: column + 1 + c.index });
      tokens.push({ text: ")", column: column + text.length - 1 });
      continue;
    }
    if (text.length > 1 && text.startsWith("(") && isChordToken(text.slice(1).replace(/\)$/, ""))) {
      tokens.push({ text: "(", column });
      text = text.slice(1);
      column += 1;
    }
    if (text.length > 1 && text.endsWith(")") && !isChordToken(text) && isChordToken(text.slice(0, -1))) {
      tokens.push({ text: text.slice(0, -1), column });
      tokens.push({ text: ")", column: column + text.length - 1 });
      continue;
    }
    tokens.push({ text, column });
  }
  return tokens;
}

/** Lines starting with ">" are musician observations/instructions, not sung lyrics. */
export function extractObservacao(line: string): string | null {
  const trimmed = line.trim();
  if (!trimmed.startsWith(">")) return null;
  return trimmed.slice(1).trim();
}

/** Lines starting with "<" are a second kind of observation, shown in another color. */
export function extractObservacaoSecundaria(line: string): string | null {
  const trimmed = line.trim();
  if (!trimmed.startsWith("<")) return null;
  return trimmed.slice(1).trim();
}

function isObservacaoLine(line: string): boolean {
  return extractObservacao(line) !== null || extractObservacaoSecundaria(line) !== null;
}

type SourceLine = { text: string; block?: BlockKind; blockStart?: boolean };

/**
 * Removes block delimiters and tags each remaining line with its block.
 * Inside an open block only its own closer counts; an unclosed block runs to the end.
 * Lines left empty by delimiter removal are dropped.
 */
function extractBlocks(lines: string[]): SourceLine[] {
  const result: SourceLine[] = [];
  let open: (typeof BLOCK_DEFS)[number] | null = null;
  let pendingStart = false;

  for (const line of lines) {
    const startedInBlock = open;
    let text = "";
    let hadDelimiter = false;
    let touchedBlock = open !== null;
    let kind = open?.kind;
    let i = 0;
    while (i < line.length) {
      if (open === null) {
        const def = BLOCK_DEFS.find((d) => line.startsWith(d.open, i));
        if (def) {
          open = def;
          kind = kind ?? def.kind;
          touchedBlock = true;
          pendingStart = true;
          hadDelimiter = true;
          i += def.open.length;
          if (text.trim() === "" && line[i] === " ") i += 1;
          continue;
        }
      } else if (line.startsWith(open.close, i)) {
        open = null;
        hadDelimiter = true;
        i += 2;
        continue;
      }
      text += line[i];
      i += 1;
    }

    if (hadDelimiter) text = text.trimEnd();
    if (hadDelimiter && text.trim() === "") {
      if (open === null && startedInBlock === null) pendingStart = false;
      continue;
    }

    const entry: SourceLine = { text };
    if (touchedBlock && kind) {
      entry.block = kind;
      if (pendingStart) {
        entry.blockStart = true;
        pendingStart = false;
      }
    }
    result.push(entry);
  }

  return result;
}

/**
 * Parses raw monospaced cifra text (chord line directly above its lyric line,
 * as pasted from sites like Cifra Club) into a line-by-line structure that
 * preserves each chord's original column so it can be rendered/repositioned
 * without depending on padding with spaces.
 */
export function parseCifra(raw: string): ParsedLine[] {
  // Zero-width chars come along when pasting from some sites; JS \s/trim() don't strip them,
  // which would make a chord token like "​D" fail to match.
  const normalized = raw.replace(/[​-‍﻿]/g, "").replace(/\r\n?/g, "\n");
  const lines = extractBlocks(normalized.split("\n"));
  const result: ParsedLine[] = [];

  let i = 0;
  while (i < lines.length) {
    const { text: line, block, blockStart } = lines[i];
    const observacao = extractObservacao(line);
    if (observacao !== null) {
      result.push({ lyrics: observacao, chords: [], isObservacao: true, ...tag(block, blockStart) });
      i += 1;
      continue;
    }
    const secundaria = extractObservacaoSecundaria(line);
    if (secundaria !== null) {
      result.push({
        lyrics: secundaria,
        chords: [],
        isObservacao: true,
        observacaoSecundaria: true,
        ...tag(block, blockStart),
      });
      i += 1;
      continue;
    }
    if (isChordLine(line)) {
      const chords = extractTokensWithColumns(line);
      const next = lines[i + 1];
      if (next !== undefined && !isChordLine(next.text) && !isObservacaoLine(next.text)) {
        result.push({
          lyrics: next.text,
          chords,
          ...tag(block ?? next.block, blockStart || (block === undefined && next.blockStart)),
        });
        i += 2;
      } else {
        result.push({ lyrics: "", chords, ...tag(block, blockStart) });
        i += 1;
      }
    } else {
      result.push({ lyrics: line, chords: [], ...tag(block, blockStart) });
      i += 1;
    }
  }

  return result;
}

function tag(block?: BlockKind, blockStart?: boolean): Pick<ParsedLine, "block" | "blockStart"> {
  if (!block) return {};
  return blockStart ? { block, blockStart: true } : { block };
}
