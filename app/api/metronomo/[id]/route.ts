import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// Exceção consciente ao "sem REST API": seguidores fazem polling a cada ~1s. Por Server
// Action as chamadas seriam enfileiradas com as demais actions do cliente.
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user) return Response.json({ error: "UNAUTHENTICATED" }, { status: 401, headers: NO_STORE });

  const { id } = await params;
  const m = await prisma.metronome.findUnique({
    where: { id },
    select: { id: true, bpm: true, beatsPerBar: true, startAt: true },
  });
  if (!m) return Response.json({ error: "NOT_FOUND" }, { status: 404, headers: NO_STORE });

  return Response.json(
    {
      id: m.id,
      bpm: m.bpm,
      beatsPerBar: m.beatsPerBar,
      startAt: m.startAt ? m.startAt.getTime() : null,
      serverNow: Date.now(),
    },
    { headers: NO_STORE },
  );
}
