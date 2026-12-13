import { createHash } from "node:crypto";
import { prisma } from "@/lib/prisma";

/** Muda a cada edição do repertório ou de suas músicas (ordem, tom, notas, cifra, inclusão/remoção). */
export async function getPlaylistStamp(playlistId: string): Promise<string | null> {
  const playlist = await prisma.playlist.findUnique({
    where: { id: playlistId },
    select: {
      updatedAt: true,
      songs: {
        orderBy: { ordem: "asc" },
        select: { songId: true, ordem: true, tom: true, notas: true, song: { select: { updatedAt: true } } },
      },
    },
  });
  if (!playlist) return null;
  const parts = playlist.songs.map(
    (s) => `${s.songId}:${s.ordem}:${s.tom ?? ""}:${s.notas ?? ""}:${s.song.updatedAt.getTime()}`
  );
  return createHash("sha1").update(`${playlist.updatedAt.getTime()}|${parts.join("|")}`).digest("hex");
}
