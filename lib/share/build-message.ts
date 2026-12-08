import { formatDate } from "@/lib/datetime";

export type ShareSong = { titulo: string; artista: string | null; linkYoutube: string | null };
export type SharePlaylist = { nome: string; data: Date; songs: ShareSong[] };

export function buildPlaylistMessage(playlist: SharePlaylist): string {
  const lines = [
    // WhatsApp só aplica negrito sem espaço colado aos asteriscos.
    `🎵 *${playlist.nome.trim().replace(/\s+/g, " ")}* — ${formatDate(playlist.data)}`,
    "",
    "Quer levar a atmosfera do nosso último culto para o seu dia a dia? Conecte-se com Deus em qualquer lugar!",
    "",
    ...playlist.songs.map((song, i) => {
      const line = `${i + 1}. ${song.titulo}${song.artista ? ` - ${song.artista}` : ""}`;
      return song.linkYoutube ? `${line}\n   ${song.linkYoutube}` : line;
    }),
  ];
  return lines.join("\n");
}

export function buildNamesOnly(playlist: SharePlaylist): string {
  return playlist.songs
    .map((song, i) => `${i + 1}. ${song.titulo}${song.artista ? ` - ${song.artista}` : ""}`)
    .join("\n");
}

export function buildLinksOnly(playlist: SharePlaylist): string {
  return playlist.songs
    .filter((song) => song.linkYoutube)
    .map((song) => song.linkYoutube)
    .join("\n");
}

export function buildWhatsAppUrl(message: string): string {
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}
