"use server";

import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/authz";
import { metronomeStartSchema } from "@/types/schemas/metronome.schema";

/** Folga entre o "Iniciar" e a 1ª batida: dá tempo de todos os seguidores lerem a agenda no polling. */
const START_LEAD_MS = 2500;

const playlistIdSchema = z.string().min(1);

export type MetronomeState = {
  id: string;
  bpm: number;
  beatsPerBar: number;
  /** epoch ms do tempo 1 do primeiro compasso; null = parado */
  startAt: number | null;
  /** epoch ms do servidor no momento da resposta (para corrigir o relógio do cliente) */
  serverNow: number;
};

function toState(m: { id: string; bpm: number; beatsPerBar: number; startAt: Date | null }): MetronomeState {
  return {
    id: m.id,
    bpm: m.bpm,
    beatsPerBar: m.beatsPerBar,
    startAt: m.startAt ? m.startAt.getTime() : null,
    serverNow: Date.now(),
  };
}

/** Abre (ou reaproveita) o metrônomo do repertório. Uma linha por repertório. */
export async function openMetronome(input: unknown): Promise<MetronomeState> {
  await requireRole("ADMIN");
  const playlistId = playlistIdSchema.parse(input);
  const m = await prisma.metronome.upsert({
    where: { playlistId },
    create: { playlistId },
    update: {},
  });
  return toState(m);
}

export async function startMetronome(input: unknown): Promise<MetronomeState> {
  await requireRole("ADMIN");
  const { playlistId, bpm, beatsPerBar } = metronomeStartSchema.parse(input);
  const startAt = new Date(Date.now() + START_LEAD_MS);
  const m = await prisma.metronome.upsert({
    where: { playlistId },
    create: { playlistId, bpm, beatsPerBar, startAt },
    update: { bpm, beatsPerBar, startAt },
  });
  return toState(m);
}

export async function stopMetronome(input: unknown): Promise<MetronomeState> {
  await requireRole("ADMIN");
  const playlistId = playlistIdSchema.parse(input);
  const m = await prisma.metronome.update({ where: { playlistId }, data: { startAt: null } });
  return toState(m);
}
