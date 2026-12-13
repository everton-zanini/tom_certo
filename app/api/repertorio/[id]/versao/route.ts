import { auth } from "@/lib/auth";
import { getPlaylistStamp } from "@/lib/playlist-stamp";

// Exceção consciente ao "sem REST API" (como /api/metronomo): a apresentação faz polling
// e, por Server Action, as chamadas ficariam na fila com as demais actions do cliente.
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user) return Response.json({ error: "UNAUTHENTICATED" }, { status: 401, headers: NO_STORE });

  const { id } = await params;
  const stamp = await getPlaylistStamp(id);
  if (!stamp) return Response.json({ error: "NOT_FOUND" }, { status: 404, headers: NO_STORE });
  return Response.json({ stamp }, { headers: NO_STORE });
}
