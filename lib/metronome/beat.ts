export type BeatPosition = {
  /** índice absoluto da batida desde o início (0 = tempo 1 do 1º compasso) */
  index: number;
  /** tempo dentro do compasso, 1..beatsPerBar */
  beat: number;
};

export function beatIntervalMs(bpm: number) {
  return 60000 / bpm;
}

/** Batida em curso no instante `now` (relógio do servidor). null antes do início. */
export function beatAt(now: number, startAt: number, bpm: number, beatsPerBar: number): BeatPosition | null {
  const elapsed = now - startAt;
  if (elapsed < 0) return null;
  const index = Math.floor(elapsed / beatIntervalMs(bpm));
  return { index, beat: (index % beatsPerBar) + 1 };
}

/** Instante (relógio do servidor) da batida de índice `index`. */
export function beatTime(index: number, startAt: number, bpm: number) {
  return startAt + index * beatIntervalMs(bpm);
}

export type ClockSample = { offset: number; rtt: number };

/** Offset servidor−cliente pela amostra de menor RTT (estilo NTP). */
export function bestOffset(samples: ClockSample[]): number | null {
  if (samples.length === 0) return null;
  return samples.reduce((best, s) => (s.rtt < best.rtt ? s : best)).offset;
}

export function sampleFrom(t0: number, t1: number, serverNow: number): ClockSample {
  return { offset: serverNow - (t0 + t1) / 2, rtt: t1 - t0 };
}
