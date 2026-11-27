"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { beatAt, beatIntervalMs, beatTime, bestOffset, sampleFrom, type BeatPosition, type ClockSample } from "./beat";

export type MetronomeSnapshot = {
  id: string;
  bpm: number;
  beatsPerBar: number;
  startAt: number | null;
  serverNow: number;
};

const POLL_MS = 1000;
/** Rodando, a agenda já está no aparelho: polling mais espaçado poupa cota do banco. */
const POLL_RUNNING_MS = 3000;
const POLL_HIDDEN_MS = 5000;
const MAX_SAMPLES = 10;
const MUTED_STORAGE_KEY = "tomcerto:metronomeMuted";

function clientNow() {
  return performance.timeOrigin + performance.now();
}

/**
 * Lê a agenda do metrônomo por polling e mantém o offset do relógio do servidor
 * (amostra de menor RTT). `serverNow()` é o "agora" no relógio do servidor.
 */
export function useMetronomeSync(id: string | null) {
  const [state, setState] = useState<MetronomeSnapshot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const samplesRef = useRef<ClockSample[]>([]);
  const offsetRef = useRef(0);
  const runningRef = useRef(false);

  useEffect(() => {
    runningRef.current = state?.startAt != null;
  }, [state?.startAt]);

  const serverNow = useCallback(() => clientNow() + offsetRef.current, []);

  const addSample = useCallback((sample: ClockSample) => {
    samplesRef.current = [...samplesRef.current, sample].slice(-MAX_SAMPLES);
    offsetRef.current = bestOffset(samplesRef.current) ?? 0;
  }, []);

  /** Aplica um estado vindo de uma Server Action (ex.: Iniciar/Parar do admin). */
  const applyLocal = useCallback((next: MetronomeSnapshot) => setState(next), []);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;

    async function poll() {
      const t0 = clientNow();
      try {
        const res = await fetch(`/api/metronomo/${id}`, { cache: "no-store" });
        const t1 = clientNow();
        if (cancelled) return;
        if (res.status === 404) setError("Metrônomo não encontrado.");
        else if (res.status === 401) setError("Sessão expirada. Entre novamente.");
        else if (res.ok) {
          const data = (await res.json()) as MetronomeSnapshot;
          if (cancelled) return;
          addSample(sampleFrom(t0, t1, data.serverNow));
          setError(null);
          setState((prev) =>
            prev &&
            prev.bpm === data.bpm &&
            prev.beatsPerBar === data.beatsPerBar &&
            prev.startAt === data.startAt
              ? prev
              : data
          );
        }
      } catch {
        // rede instável: mantém o último estado e tenta de novo
      }
      if (!cancelled) {
        const delay = document.hidden ? POLL_HIDDEN_MS : runningRef.current ? POLL_RUNNING_MS : POLL_MS;
        timer = setTimeout(poll, delay);
      }
    }

    poll();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [id, addSample]);

  return { state, error, serverNow, applyLocal };
}

/** Batida atual (re-renderiza só quando muda) e ms que faltam para começar. */
export function useBeat(state: MetronomeSnapshot | null, serverNow: () => number) {
  const [position, setPosition] = useState<BeatPosition | null>(null);
  const [countdown, setCountdown] = useState<number | null>(null);
  const startAt = state?.startAt ?? null;
  const bpm = state?.bpm ?? 0;
  const beatsPerBar = state?.beatsPerBar ?? 4;

  useEffect(() => {
    if (startAt === null) return;
    let raf = 0;
    let lastIndex = -1;
    let lastSecond = -1;
    function frame() {
      const now = serverNow();
      const pos = beatAt(now, startAt!, bpm, beatsPerBar);
      if (pos) {
        if (pos.index !== lastIndex) {
          lastIndex = pos.index;
          setPosition(pos);
          setCountdown(null);
        }
      } else {
        const seconds = Math.ceil((startAt! - now) / 1000);
        if (seconds !== lastSecond) {
          lastSecond = seconds;
          setCountdown(seconds);
          setPosition(null);
        }
      }
      raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [startAt, bpm, beatsPerBar, serverNow]);

  const running = startAt !== null;
  return { position: running ? position : null, countdown: running ? countdown : null, running };
}

/**
 * Clique por Web Audio com lookahead: agenda cada batida no relógio do AudioContext,
 * independente de travadas da thread principal. Acento (mais agudo/forte) no tempo 1.
 * O AudioContext só pode nascer num gesto do usuário: chame `unlock()` num onClick.
 */
export function useMetronomeAudio(state: MetronomeSnapshot | null, serverNow: () => number) {
  const ctxRef = useRef<AudioContext | null>(null);
  const [unlocked, setUnlocked] = useState(false);
  const [muted, setMuted] = useState(false);

  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (localStorage.getItem(MUTED_STORAGE_KEY) === "1") setMuted(true);
    } catch {}
  }, []);

  const unlock = useCallback(() => {
    if (!ctxRef.current) {
      const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      ctxRef.current = new Ctx();
      // iOS só libera o áudio de fato após tocar algo dentro do gesto.
      const buffer = ctxRef.current.createBuffer(1, 1, 22050);
      const src = ctxRef.current.createBufferSource();
      src.buffer = buffer;
      src.connect(ctxRef.current.destination);
      src.start(0);
    }
    void ctxRef.current.resume();
    setUnlocked(true);
  }, []);

  const toggleMuted = useCallback(() => {
    setMuted((m) => {
      const next = !m;
      try {
        localStorage.setItem(MUTED_STORAGE_KEY, next ? "1" : "0");
      } catch {}
      return next;
    });
  }, []);

  const startAt = state?.startAt ?? null;
  const bpm = state?.bpm ?? 0;
  const beatsPerBar = state?.beatsPerBar ?? 4;

  useEffect(() => {
    const ctx = ctxRef.current;
    if (startAt === null || muted || !unlocked || !ctx) return;
    const LOOKAHEAD_MS = 120;
    const interval = beatIntervalMs(bpm);
    let lastScheduled = -1;
    // Compensa a latência de saída (ex.: fone Bluetooth) para o som sair junto dos outros.
    const outputLatencyMs = ((ctx.outputLatency || ctx.baseLatency || 0) as number) * 1000;

    const tick = () => {
      if (ctx.state === "suspended") void ctx.resume();
      const now = serverNow();
      let next = Math.max(lastScheduled + 1, Math.ceil((now - startAt) / interval));
      while (beatTime(next, startAt, bpm) - outputLatencyMs < now + LOOKAHEAD_MS) {
        const delay = beatTime(next, startAt, bpm) - now - outputLatencyMs;
        if (next >= 0 && delay >= -5) {
          click(ctx, ctx.currentTime + Math.max(0, delay) / 1000, next % beatsPerBar === 0);
        }
        lastScheduled = next;
        next++;
      }
    };
    tick();
    const timer = setInterval(tick, 25);
    return () => clearInterval(timer);
  }, [startAt, bpm, beatsPerBar, muted, unlocked, serverNow]);

  useEffect(() => () => void ctxRef.current?.close(), []);

  return { unlock, unlocked, muted, toggleMuted };
}

function click(ctx: AudioContext, when: number, accent: boolean) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.frequency.value = accent ? 1760 : 1100;
  gain.gain.setValueAtTime(0.0001, when);
  gain.gain.exponentialRampToValueAtTime(accent ? 1 : 0.55, when + 0.002);
  gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.05);
  osc.connect(gain).connect(ctx.destination);
  osc.start(when);
  osc.stop(when + 0.06);
}

/** Mantém a tela acesa enquanto o metrônomo roda (onde houver suporte). */
export function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let released = false;
    const request = async () => {
      try {
        lock = await navigator.wakeLock.request("screen");
        if (released) void lock.release();
      } catch {}
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") void request();
    };
    void request();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      released = true;
      document.removeEventListener("visibilitychange", onVisible);
      void lock?.release();
    };
  }, [active]);
}
