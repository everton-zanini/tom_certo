import { notFound } from "next/navigation";
import { getPerformPlaylistData } from "@/services/perform.actions";
import { SongViewer } from "@/components/song/SongViewer";
import { auth } from "@/lib/auth";
import { getPlaylistStamp } from "@/lib/playlist-stamp";

export default async function PerformPage({
  params,
}: {
  params: Promise<{ playlistId: string; songId: string }>;
}) {
  const { playlistId, songId } = await params;
  const [songs, session, stamp] = await Promise.all([
    getPerformPlaylistData(playlistId),
    auth(),
    getPlaylistStamp(playlistId),
  ]);
  const initialIndex = songs.findIndex((s) => s.song.id === songId);
  if (initialIndex < 0) notFound();
  const { song, lines, favorited } = songs[initialIndex];

  return (
    <SongViewer
      song={song}
      initialLines={lines}
      favorited={favorited}
      performNav={{ playlistId, songs, initialIndex, stamp }}
      isAdmin={session?.user?.role === "ADMIN"}
    />
  );
}
