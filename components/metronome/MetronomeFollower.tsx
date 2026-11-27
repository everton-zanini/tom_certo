"use client";

import { useEffect, useState } from "react";
import { Maximize, Minimize, Timer, Volume2, VolumeX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MetronomeOverlay } from "@/components/metronome/MetronomeOverlay";
import { useBeat, useMetronomeAudio, useMetronomeSync, useWakeLock } from "@/lib/metronome/use-metronome";

/** Tela de quem leu o QR: segue a agenda do líder; pode abrir/fechar a exibição em tela inteira. */
export function MetronomeFollower({ id }: { id: string }) {
  const { state, error, serverNow } = useMetronomeSync(id);
  const { position, countdown, running } = useBeat(state, serverNow);
  const audio = useMetronomeAudio(state, serverNow);
  const [overlayOpen, setOverlayOpen] = useState(false);
  useWakeLock(running);

  // Quando o líder inicia, abre a exibição sozinho; ao parar, fecha.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setOverlayOpen(running);
  }, [running, state?.startAt]);

  const soundButton = (
    <Button
      variant={audio.unlocked && !audio.muted ? "default" : "outline"}
      onClick={() => {
        if (!audio.unlocked) {
          audio.unlock();
          if (audio.muted) audio.toggleMuted();
        } else {
          audio.toggleMuted();
        }
      }}
    >
      {audio.unlocked && !audio.muted ? <Volume2 className="size-4" /> : <VolumeX className="size-4" />}
      {audio.unlocked && !audio.muted ? "Som ligado" : "Ativar som"}
    </Button>
  );

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-6 p-6 text-center">
      <Timer className="size-12 text-stage" />
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold">Metrônomo</h1>
        {error ? (
          <p className="text-sm text-destructive">{error}</p>
        ) : !state ? (
          <p className="text-sm text-muted-foreground">Conectando…</p>
        ) : running ? (
          <p className="text-sm text-muted-foreground">
            Tocando · {state.bpm} BPM · {state.beatsPerBar} tempos
          </p>
        ) : (
          <p className="text-sm text-muted-foreground">Aguardando o líder iniciar…</p>
        )}
      </div>

      <div className="flex flex-wrap justify-center gap-2">
        {soundButton}
        <Button variant="outline" onClick={() => setOverlayOpen(true)} disabled={!state}>
          <Maximize className="size-4" /> Abrir exibição
        </Button>
      </div>
      <p className="max-w-xs text-xs text-muted-foreground">
        Toque em “Ativar som” antes do início para ouvir o clique. Mantenha esta tela aberta.
      </p>

      {overlayOpen && state && (
        <MetronomeOverlay
          solid
          position={running ? position : null}
          countdown={countdown}
          bpm={state.bpm}
          beatsPerBar={state.beatsPerBar}
          actions={
            <>
              {!running && <span className="px-2 text-xs text-muted-foreground">Aguardando…</span>}
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={audio.unlocked && !audio.muted ? "Silenciar" : "Ativar som"}
                onClick={() => {
                  if (!audio.unlocked) {
                    audio.unlock();
                    if (audio.muted) audio.toggleMuted();
                  } else audio.toggleMuted();
                }}
              >
                {audio.unlocked && !audio.muted ? <Volume2 /> : <VolumeX />}
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setOverlayOpen(false)} className="text-stage">
                <Minimize className="size-4" /> Fechar
              </Button>
            </>
          }
        />
      )}
    </div>
  );
}
