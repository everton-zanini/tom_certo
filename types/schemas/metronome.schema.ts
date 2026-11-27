import { z } from "zod";

export const BEATS_PER_BAR_OPTIONS = [2, 3, 4, 6] as const;
export const BPM_MIN = 30;
export const BPM_MAX = 240;

export const metronomeStartSchema = z.object({
  playlistId: z.string().min(1),
  bpm: z.coerce.number().int().min(BPM_MIN).max(BPM_MAX),
  beatsPerBar: z.coerce
    .number()
    .int()
    .refine((n) => (BEATS_PER_BAR_OPTIONS as readonly number[]).includes(n), "Compasso inválido"),
});

export type MetronomeStartInput = z.infer<typeof metronomeStartSchema>;
