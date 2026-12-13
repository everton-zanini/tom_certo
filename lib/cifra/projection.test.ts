import { describe, expect, it } from "vitest";
import { parseCifra } from "./parser";
import { toProjectionLines } from "./projection";

describe("toProjectionLines", () => {
  it("deixa só a letra", () => {
    const raw = [
      "Intro: C G Am F",
      "",
      "> entra só voz",
      "[Verso 1]",
      "C        G",
      "Primeira linha",
      "",
      "",
      "Refrão:",
      "/# Am     F",
      "Canto do refrão {2x} #/",
      "< baixo entra",
      "",
    ].join("\n");
    const out = toProjectionLines(parseCifra(raw));
    expect(out.map((l) => l.lyrics)).toEqual(["Primeira linha", "", "Canto do refrão "]);
    expect(out.every((l) => !l.block && l.chords.length === 0)).toBe(true);
  });
});
