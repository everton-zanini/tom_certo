import { describe, expect, it } from "vitest";
import { beatAt, beatTime, bestOffset, sampleFrom } from "./beat";

describe("beatAt", () => {
  it("retorna null antes do início", () => {
    expect(beatAt(999, 1000, 60, 4)).toBeNull();
  });

  it("conta 1..N com acento ciclando no compasso", () => {
    expect(beatAt(1000, 1000, 60, 4)).toEqual({ index: 0, beat: 1 });
    expect(beatAt(2500, 1000, 60, 4)).toEqual({ index: 1, beat: 2 });
    expect(beatAt(4000, 1000, 60, 4)).toEqual({ index: 3, beat: 4 });
    expect(beatAt(5000, 1000, 60, 4)).toEqual({ index: 4, beat: 1 });
  });

  it("quem entra no meio cai na batida certa", () => {
    // 120 bpm = 500ms; 10 s depois = batida 20 → compasso de 3 → tempo 3
    expect(beatAt(11000, 1000, 120, 3)).toEqual({ index: 20, beat: 3 });
  });
});

describe("beatTime", () => {
  it("calcula o instante da batida", () => {
    expect(beatTime(4, 1000, 120)).toBe(3000);
  });
});

describe("clock offset", () => {
  it("usa a amostra de menor RTT", () => {
    const a = sampleFrom(0, 400, 10_300); // offset 10100, rtt 400
    const b = sampleFrom(1000, 1040, 11_070); // offset 10050, rtt 40
    expect(bestOffset([a, b])).toBe(10050);
    expect(bestOffset([])).toBeNull();
  });
});
