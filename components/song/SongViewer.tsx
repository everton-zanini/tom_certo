"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Minimize, Music, Pause, Play, Presentation, SlidersHorizontal } from "lucide-react";
import { ChordSheet } from "@/components/song/ChordSheet";
import { TransposeControl } from "@/components/song/TransposeControl";
import { FontSizeControl } from "@/components/song/FontSizeControl";
import { TeleprompterControls, useTeleprompter } from "@/components/song/Teleprompter";
import { YouTubeButton } from "@/components/song/YouTubeButton";
import { FavoriteButton } from "@/components/song/FavoriteButton";
import Link from "next/link";
import { FullscreenToggle } from "@/components/song/FullscreenToggle";
import { Button, buttonVariants } from "@/components/ui/button";
import { transposeChord, transposeLines } from "@/lib/cifra/transpose";
import type { ParsedLine } from "@/lib/cifra/parser";
import { toProjectionLines } from "@/lib/cifra/projection";
import { NotaColorPicker } from "@/components/playlist/NotaColorPicker";
import type { NotaCorValue } from "@/lib/nota-colors";
import { CHORD_COLOR_STORAGE_KEY, getChordColorClass } from "@/lib/chord-colors";
import { getPerformPlaylistData, type PerformSong } from "@/services/perform.actions";
import { toast } from "sonner";

const SYNC_EVERY_MS = 15_000;

const FONT_SIZE_STORAGE_KEY = "tomcerto:fontSize";
const SPEED_STORAGE_KEY = "tomcerto:teleprompterSpeed";
const PROJECTION_STORAGE_KEY = "tomcerto:projection";

export type SongViewerSong = {
  id: string;
  titulo: string;
  artista: string | null;
  tomAtual: string;
  bpm: number | null;
  linkYoutube: string | null;
};

export function SongViewer({
  song,
  initialLines,
  favorited,
  performNav,
}: {
  song: SongViewerSong;
  initialLines: ParsedLine[];
  favorited: boolean;
  performNav?: { playlistId: string; songs: PerformSong[]; initialIndex: number; stamp: string | null };
  isAdmin?: boolean;
}) {
  const [currentSong, setCurrentSong] = useState(song);
  const [currentLines, setCurrentLines] = useState(initialLines);
  const [currentFavorited, setCurrentFavorited] = useState(favorited);
  const [performSongs, setPerformSongs] = useState(performNav?.songs ?? []);
  const [index, setIndex] = useState(performNav?.initialIndex ?? 0);
  const nav = performNav
    ? { prevIndex: index > 0 ? index - 1 : null, nextIndex: index < performSongs.length - 1 ? index + 1 : null }
    : null;
  const [fontSize, setFontSize] = useState(18);
  const [chordColor, setChordColor] = useState<NotaCorValue | null>(null);
  const [transposeSteps, setTransposeSteps] = useState(0);
  const [projectionMode, setProjectionMode] = useState(false);
  const [teleprompterPlaying, setTeleprompterPlaying] = useState(false);
  const [teleprompterSpeed, setTeleprompterSpeed] = useState(40);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showMore, setShowMore] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const displayLines = useMemo(() => {
    const lines = transposeLines(currentLines, transposeSteps);
    return projectionMode ? toProjectionLines(lines) : lines;
  }, [currentLines, transposeSteps, projectionMode]);
  const displayKey = transposeChord(currentSong.tomAtual, transposeSteps);

  useTeleprompter(containerRef, teleprompterSpeed, teleprompterPlaying);

  useEffect(() => {
    // Deferred to an effect (not a lazy useState initializer) because localStorage
    // is unavailable during SSR and reading it during the client's first render
    // would produce a hydration mismatch.
    const stored = localStorage.getItem(CHORD_COLOR_STORAGE_KEY) as NotaCorValue | null;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (stored) setChordColor(stored);
    const storedSize = Number(localStorage.getItem(FONT_SIZE_STORAGE_KEY));
    if (storedSize >= 12 && storedSize <= 40) setFontSize(storedSize);
    const storedSpeed = Number(localStorage.getItem(SPEED_STORAGE_KEY));
    if (storedSpeed >= 10 && storedSpeed <= 200) setTeleprompterSpeed(storedSpeed);
    if (localStorage.getItem(PROJECTION_STORAGE_KEY) === "1") setProjectionMode(true);
  }, []);

  function handleFontSizeChange(next: number) {
    setFontSize(next);
    localStorage.setItem(FONT_SIZE_STORAGE_KEY, String(next));
  }

  function handleSpeedChange(next: number) {
    setTeleprompterSpeed(next);
    localStorage.setItem(SPEED_STORAGE_KEY, String(next));
  }

  function handleProjectionToggle() {
    const next = !projectionMode;
    setProjectionMode(next);
    localStorage.setItem(PROJECTION_STORAGE_KEY, next ? "1" : "0");
  }

  function handleChordColorChange(next: NotaCorValue | null) {
    setChordColor(next);
    if (next) {
      localStorage.setItem(CHORD_COLOR_STORAGE_KEY, next);
    } else {
      localStorage.removeItem(CHORD_COLOR_STORAGE_KEY);
    }
  }

  useEffect(() => {
    function handleFullscreenChange() {
      setIsFullscreen(document.fullscreenElement === containerRef.current);
    }
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    return () => document.removeEventListener("fullscreenchange", handleFullscreenChange);
  }, []);

  async function toggleFullscreen() {
    if (!document.fullscreenEnabled || !containerRef.current) return;
    if (document.fullscreenElement) {
      await document.exitFullscreen();
    } else {
      await containerRef.current.requestFullscreen();
    }
  }

  // Todo o repertório já veio carregado: trocar de música é só trocar estado, sem
  // rede. Não navega de rota para o viewer não desmontar — uma troca de rota tiraria
  // o elemento em tela cheia do DOM e o navegador sairia da tela cheia.
  function goToSong(nextIndex: number) {
    const target = performSongs[nextIndex];
    if (!performNav || !target) return;
    setIndex(nextIndex);
    setCurrentSong(target.song);
    setCurrentLines(target.lines);
    setCurrentFavorited(target.favorited);
    setTransposeSteps(0);
    if (containerRef.current) containerRef.current.scrollTop = 0;
    window.history.replaceState(null, "", `/perform/${performNav.playlistId}/${target.song.id}`);
  }

  // Admin editou o repertório/músicas: troca os dados sem remontar (mantém tela cheia).
  const currentSongIdRef = useRef(currentSong.id);
  useEffect(() => {
    currentSongIdRef.current = currentSong.id;
  }, [currentSong.id]);
  const playlistId = performNav?.playlistId;
  const initialStamp = performNav?.stamp;
  useEffect(() => {
    if (!playlistId || !initialStamp) return;
    let stamp = initialStamp;
    let busy = false;
    async function sync() {
      if (busy || document.visibilityState !== "visible") return;
      busy = true;
      try {
        const res = await fetch(`/api/repertorio/${playlistId}/versao`, { cache: "no-store" });
        if (!res.ok) return;
        const { stamp: latest } = (await res.json()) as { stamp: string };
        if (latest === stamp) return;
        const songs = await getPerformPlaylistData(playlistId!);
        stamp = latest;
        setPerformSongs(songs);
        const i = songs.findIndex((s) => s.song.id === currentSongIdRef.current);
        if (i >= 0) {
          setIndex(i);
          setCurrentSong(songs[i].song);
          setCurrentLines(songs[i].lines);
          setCurrentFavorited(songs[i].favorited);
        } else {
          // Música atual saiu do repertório: continua na tela; anterior/próxima já usam a lista nova.
          setIndex((prev) => Math.max(0, Math.min(prev, songs.length - 1)));
        }
        toast("Repertório atualizado");
      } catch {
        // Offline ou falha passageira: tenta de novo na próxima checagem.
      } finally {
        busy = false;
      }
    }
    const interval = setInterval(sync, SYNC_EVERY_MS);
    document.addEventListener("visibilitychange", sync);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [playlistId, initialStamp]);

  function handleFavoriteChange(next: boolean) {
    setCurrentFavorited(next);
    if (performNav) {
      setPerformSongs((songs) => songs.map((s, i) => (i === index ? { ...s, favorited: next } : s)));
    }
  }

  return (
    <div className="flex flex-1 flex-col">
      <div className="border-b bg-background">
        <div className="flex items-center gap-3 px-4 pt-3 pb-2">
          {performNav && (
            <Link
              href={`/playlists/${performNav.playlistId}`}
              aria-label="Voltar ao repertório"
              className={buttonVariants({ variant: "ghost", size: "icon" })}
            >
              <ChevronLeft className="size-5" />
            </Link>
          )}
          <span
            aria-label={`Tom ${displayKey}`}
            className="flex min-w-14 items-center justify-center rounded-lg bg-primary px-2 py-1.5 text-3xl leading-none font-bold text-primary-foreground"
          >
            {displayKey}
          </span>
          {currentSong.bpm && (
            <span className="text-xl font-bold text-muted-foreground">{currentSong.bpm} BPM</span>
          )}
          <div className="flex-1" />
          <FavoriteButton
            key={currentSong.id}
            songId={currentSong.id}
            initialFavorited={currentFavorited}
            onChange={handleFavoriteChange}
          />
        </div>
        <div className="min-w-0 px-4 pb-2">
          <h1 className="truncate text-xl leading-tight font-bold">{currentSong.titulo}</h1>
          {currentSong.artista && (
            <p className="truncate text-sm text-muted-foreground">{currentSong.artista}</p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2 px-4 pb-2.5">
          {!projectionMode && (
            <TransposeControl currentKey={displayKey} onChange={(d) => setTransposeSteps((s) => s + d)} />
          )}
          <FontSizeControl fontSize={fontSize} onChange={handleFontSizeChange} />
          <Button
            variant={teleprompterPlaying ? "default" : "outline"}
            size="sm"
            onClick={() => setTeleprompterPlaying((p) => !p)}
            className={teleprompterPlaying ? "bg-stage text-stage-foreground hover:bg-stage/85" : undefined}
          >
            {teleprompterPlaying ? <Pause className="size-4" /> : <Play className="size-4" />}
            Rolagem
          </Button>
          <FullscreenToggle isFullscreen={isFullscreen} onToggle={toggleFullscreen} />
          {currentSong.linkYoutube && <YouTubeButton key={currentSong.id} url={currentSong.linkYoutube} />}
          <Button
            variant={showMore ? "secondary" : "outline"}
            size="sm"
            aria-expanded={showMore}
            onClick={() => setShowMore((v) => !v)}
          >
            <SlidersHorizontal className="size-4" />
            Mais
          </Button>
        </div>
        {showMore && (
          <div className="flex flex-wrap items-center gap-2 border-t px-4 py-2.5">
            <Button variant={projectionMode ? "default" : "outline"} size="sm" onClick={handleProjectionToggle}>
              {projectionMode ? <Music className="size-4" /> : <Presentation className="size-4" />}
              Projeção
            </Button>
            {!projectionMode && (
              <div className="flex items-center gap-1.5 rounded-md border px-2 py-1">
                <span className="text-sm text-muted-foreground">Cor dos acordes</span>
                <NotaColorPicker value={chordColor} onChange={handleChordColorChange} />
              </div>
            )}
            <TeleprompterControls
              playing={teleprompterPlaying}
              onTogglePlaying={() => setTeleprompterPlaying((p) => !p)}
              speed={teleprompterSpeed}
              onSpeedChange={handleSpeedChange}
            />
          </div>
        )}
      </div>

      {nav && (
        <div className="flex items-center justify-between border-b px-3 py-1.5">
          <Button
            variant="ghost"
            disabled={nav.prevIndex === null}
            onClick={() => nav.prevIndex !== null && goToSong(nav.prevIndex)}
          >
            <ChevronLeft className="size-4" /> Anterior
          </Button>
          <Button
            variant="ghost"
            disabled={nav.nextIndex === null}
            onClick={() => nav.nextIndex !== null && goToSong(nav.nextIndex)}
          >
            Próxima <ChevronRight className="size-4" />
          </Button>
        </div>
      )}

      <div
        ref={containerRef}
        onClick={() => setTeleprompterPlaying((p) => !p)}
        className="flex-1 overflow-y-auto bg-background p-4 pb-24"
        style={{ ["--cifra-font-size" as string]: `${fontSize}px` }}
      >
        {isFullscreen && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="pt-safe sticky top-0 z-50 -mx-4 -mt-4 mb-4 border-b bg-background/95 px-4 py-3 text-center backdrop-blur"
          >
            <p className="text-lg font-bold">
              <span className="text-primary">{displayKey}</span>
              {currentSong.bpm && <span className="text-muted-foreground"> · {currentSong.bpm} BPM</span>}
            </p>
            <p className="text-lg font-bold">{currentSong.titulo}</p>
            {currentSong.artista && <p className="text-sm text-muted-foreground">{currentSong.artista}</p>}
          </div>
        )}

        <ChordSheet
          lines={displayLines}
          showChords={!projectionMode}
          chordColorClass={getChordColorClass(chordColor)}
        />

        {isFullscreen && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="pb-safe fixed inset-x-0 bottom-6 z-50 flex justify-center"
          >
            <div className="flex items-center gap-1 rounded-full border border-stage/50 bg-background/95 p-1 shadow-lg backdrop-blur">
              {nav && (
                <Button
                  variant="ghost"
                  disabled={nav.prevIndex === null}
                  aria-label="Música anterior"
                  onClick={() => nav.prevIndex !== null && goToSong(nav.prevIndex)}
                >
                  <ChevronLeft className="size-4" /> Anterior
                </Button>
              )}
              <Button variant="ghost" onClick={toggleFullscreen} aria-label="Sair da tela cheia" className="text-stage">
                <Minimize className="size-4" /> Sair
              </Button>
              {nav && (
                <Button
                  variant="ghost"
                  disabled={nav.nextIndex === null}
                  aria-label="Próxima música"
                  onClick={() => nav.nextIndex !== null && goToSong(nav.nextIndex)}
                >
                  Próxima <ChevronRight className="size-4" />
                </Button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
