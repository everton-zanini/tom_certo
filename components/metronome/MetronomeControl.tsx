"use client";

import { useCallback, useEffect, useState, useTransition, type RefObject } from "react";
import { createPortal } from "react-dom";
import { QRCodeSVG } from "qrcode.react";
import { EyeOff, Minus, Plus, Square, Timer, Volume2, VolumeX } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { MetronomeOverlay } from "@/components/metronome/MetronomeOverlay";
import {
  useBeat,
  useMetronomeAudio,
  useMetronomeSync,
  useWakeLock,
  type MetronomeSnapshot,
} from "@/lib/metronome/use-metronome";
import { openMetronome, startMetronome, stopMetronome } from "@/services/metronome.actions";
import { BEATS_PER_BAR_OPTIONS, BPM_MAX, BPM_MIN } from "@/types/schemas/metronome.schema";

const SETTINGS_STORAGE_KEY = "tomcerto:metronomeSettings";
/** Contagem de entrada do metrônomo local (sem rede, não precisa esperar polling). */
const LOCAL_LEAD_MS = 600;

const localNow = () => performance.timeOrigin + performance.now();

function clampBpm(n: number) {
  return Math.min(BPM_MAX, Math.max(BPM_MIN, Math.round(n) || BPM_MIN));
}

/**
 * Metrônomo do modo apresentação. ADMIN: sincronizado no servidor + QR para os músicos
 * seguirem. Demais perfis: metrônomo só neste aparelho.
 * Tudo é montado dentro de `container` para continuar visível em tela cheia.
 */
export function MetronomeControl({
  playlistId,
  isAdmin,
  container,
}: {
  playlistId: string;
  isAdmin: boolean;
  container: RefObject<HTMLElement | null>;
}) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [overlayVisible, setOverlayVisible] = useState(false);
  const [bpm, setBpm] = useState(72);
  const [beatsPerBar, setBeatsPerBar] = useState(4);
  const [metronomeId, setMetronomeId] = useState<string | null>(null);
  const [localState, setLocalState] = useState<MetronomeSnapshot | null>(null);
  const [pending, startTransition] = useTransition();

  const sync = useMetronomeSync(isAdmin ? metronomeId : null);
  const state = isAdmin ? sync.state : localState;
  const serverNow = isAdmin ? sync.serverNow : localNow;
  const { position, countdown, running } = useBeat(state, serverNow);
  const audio = useMetronomeAudio(state, serverNow);
  useWakeLock(running);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(SETTINGS_STORAGE_KEY) ?? "null");
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (saved?.bpm) setBpm(clampBpm(saved.bpm));
      if ((BEATS_PER_BAR_OPTIONS as readonly number[]).includes(saved?.beatsPerBar)) setBeatsPerBar(saved.beatsPerBar);
    } catch {}
  }, []);

  const saveSettings = useCallback((next: { bpm: number; beatsPerBar: number }) => {
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
    } catch {}
  }, []);

  function openDialog() {
    setDialogOpen(true);
    if (isAdmin && !metronomeId) {
      startTransition(async () => {
        try {
          const m = await openMetronome(playlistId);
          setMetronomeId(m.id);
          sync.applyLocal(m);
          if (m.startAt === null) {
            setBpm(m.bpm);
            setBeatsPerBar(m.beatsPerBar);
          }
        } catch {
          toast.error("Não foi possível abrir o metrônomo.");
        }
      });
    }
  }

  function handleStart() {
    audio.unlock(); // gesto do usuário: libera o áudio
    const settings = { bpm: clampBpm(bpm), beatsPerBar };
    saveSettings(settings);
    if (!isAdmin) {
      const now = localNow();
      setLocalState({ id: "local", ...settings, startAt: now + LOCAL_LEAD_MS, serverNow: now });
      setDialogOpen(false);
      setOverlayVisible(true);
      return;
    }
    startTransition(async () => {
      try {
        const m = await startMetronome({ playlistId, ...settings });
        setMetronomeId(m.id);
        sync.applyLocal(m);
        setDialogOpen(false);
        setOverlayVisible(true);
      } catch {
        toast.error("Não foi possível iniciar o metrônomo.");
      }
    });
  }

  function handleStop() {
    setOverlayVisible(false);
    if (!isAdmin) {
      setLocalState(null);
      return;
    }
    startTransition(async () => {
      try {
        const m = await stopMetronome(playlistId);
        sync.applyLocal(m);
      } catch {
        toast.error("Não foi possível parar o metrônomo.");
      }
    });
  }

  const followUrl =
    metronomeId && typeof window !== "undefined" ? `${window.location.origin}/metronomo/${metronomeId}` : null;

  return (
    <>
      <Button
        variant={running ? "default" : "outline"}
        size="sm"
        onClick={() => (running && !overlayVisible ? setOverlayVisible(true) : openDialog())}
        className={running ? "bg-stage text-stage-foreground hover:bg-stage/85" : undefined}
      >
        <Timer className="size-4" />
        Metrônomo
      </Button>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent container={container} className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Metrônomo</DialogTitle>
            <DialogDescription>
              {isAdmin
                ? "Músicos que lerem o QR code seguem este compasso. Ao iniciar, todos começam juntos."
                : "Metrônomo só neste aparelho."}
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <span className="text-sm font-medium">BPM</span>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="icon" aria-label="Diminuir BPM" onClick={() => setBpm((b) => clampBpm(b - 1))}>
                  <Minus />
                </Button>
                <Input
                  type="number"
                  inputMode="numeric"
                  min={BPM_MIN}
                  max={BPM_MAX}
                  value={bpm}
                  onChange={(e) => setBpm(Number(e.target.value))}
                  onBlur={() => setBpm((b) => clampBpm(b))}
                  className="w-24 text-center text-lg font-semibold"
                />
                <Button variant="outline" size="icon" aria-label="Aumentar BPM" onClick={() => setBpm((b) => clampBpm(b + 1))}>
                  <Plus />
                </Button>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-sm font-medium">Tempos por compasso</span>
              <div className="flex gap-2">
                {BEATS_PER_BAR_OPTIONS.map((n) => (
                  <Button
                    key={n}
                    variant={beatsPerBar === n ? "default" : "outline"}
                    onClick={() => setBeatsPerBar(n)}
                    className="flex-1"
                  >
                    {n}
                  </Button>
                ))}
              </div>
            </div>

            {isAdmin && (
              <div className="flex flex-col items-center gap-2 rounded-lg border p-3">
                {followUrl ? (
                  <>
                    <div className="rounded-md bg-white p-2">
                      <QRCodeSVG value={followUrl} size={180} />
                    </div>
                    <p className="text-center text-xs text-muted-foreground">
                      Escaneie para seguir o metrônomo (requer login)
                    </p>
                  </>
                ) : (
                  <p className="py-16 text-sm text-muted-foreground">Gerando QR code…</p>
                )}
              </div>
            )}

            <div className="flex gap-2">
              {running && (
                <Button variant="outline" className="flex-1" disabled={pending} onClick={handleStop}>
                  <Square className="size-4" /> Parar
                </Button>
              )}
              <Button
                className="flex-1 bg-stage text-stage-foreground hover:bg-stage/85"
                disabled={pending || (isAdmin && !metronomeId)}
                onClick={handleStart}
              >
                <Timer className="size-4" /> {running ? "Reiniciar" : "Iniciar"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {running &&
        overlayVisible &&
        state &&
        container.current &&
        // Portal no elemento da cifra: em tela cheia só os descendentes dele aparecem.
        createPortal(
        <MetronomeOverlay
          position={position}
          countdown={countdown}
          bpm={state.bpm}
          beatsPerBar={state.beatsPerBar}
          actions={
            <>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={audio.muted ? "Ativar som" : "Silenciar"}
                onClick={() => {
                  audio.unlock();
                  audio.toggleMuted();
                }}
              >
                {audio.muted ? <VolumeX /> : <Volume2 />}
              </Button>
              <Button variant="ghost" size="icon-sm" aria-label="Ocultar metrônomo" onClick={() => setOverlayVisible(false)}>
                <EyeOff />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                disabled={pending}
                onClick={handleStop}
                className="text-stage"
              >
                <Square className="size-4" /> Parar
              </Button>
            </>
          }
        />,
        container.current
      )}
    </>
  );
}
