"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import type { BeatPosition } from "@/lib/metronome/beat";

/**
 * Camada transparente por cima da tela com o tempo atual em destaque (tempo 1 acentuado).
 * Não captura toques: só os `actions` são clicáveis.
 */
export function MetronomeOverlay({
  position,
  countdown,
  beatsPerBar,
  bpm,
  actions,
  solid = false,
}: {
  position: BeatPosition | null;
  countdown: number | null;
  beatsPerBar: number;
  bpm: number;
  actions?: ReactNode;
  /** fundo opaco (tela do seguidor) em vez de transparente (sobre a cifra) */
  solid?: boolean;
}) {
  const accent = position?.beat === 1;

  return (
    <div
      className={cn(
        "pointer-events-none fixed inset-0 z-45 flex flex-col items-center justify-center",
        solid ? "bg-background" : "bg-background/20"
      )}
      aria-live="off"
    >
      <div className="flex flex-1 flex-col items-center justify-center gap-6">
        {countdown !== null ? (
          <div className="flex flex-col items-center gap-2 text-muted-foreground">
            <span className="text-sm font-medium tracking-wide uppercase">Começando em</span>
            <span className="text-7xl font-bold tabular-nums">{countdown}</span>
          </div>
        ) : (
          <span
            key={position?.index ?? "idle"}
            className={cn(
              "animate-in leading-none font-black tabular-nums duration-150 zoom-in-90 fade-in-50 select-none",
              solid ? "text-[min(60vw,60vh)]" : "text-[min(45vw,45vh)]",
              accent ? "text-stage" : "text-foreground",
              !solid && (accent ? "opacity-70" : "opacity-40")
            )}
          >
            {position?.beat ?? "–"}
          </span>
        )}

        <div className="flex gap-3">
          {Array.from({ length: beatsPerBar }, (_, i) => (
            <span
              key={i}
              className={cn(
                "size-4 rounded-full border-2 transition-colors duration-75",
                i === 0 ? "border-stage" : "border-foreground/40",
                position?.beat === i + 1 && (i === 0 ? "bg-stage" : "bg-foreground/70")
              )}
            />
          ))}
        </div>
      </div>

      <div
        onClick={(e) => e.stopPropagation()}
        className="pb-safe pointer-events-auto mb-6 flex items-center gap-2 rounded-full border border-stage/50 bg-background/95 p-1 pl-4 shadow-lg backdrop-blur"
      >
        <span className="text-sm font-semibold tabular-nums">
          {bpm} BPM · {beatsPerBar} tempos
        </span>
        {actions}
      </div>
    </div>
  );
}
