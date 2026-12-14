import { useCallback, useEffect, useRef, useState } from 'react';
import { Maximize2, Pause, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import type { Movie } from '../shared/types';

interface TrailerPlayerProps {
  movie: Movie;
  autoPlay?: boolean;
  onMilestoneProgress?: (ratio: number) => void;
}

const TRAILER_DURATION_SEC = 24;

function wrapTextLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export function TrailerPlayer({ movie, autoPlay = false, onMilestoneProgress }: TrailerPlayerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const masterGainRef = useRef<GainNode | null>(null);
  const milestoneSentRef = useRef<Set<number>>(new Set());

  const [isPlaying, setIsPlaying] = useState(autoPlay);
  const [isMuted, setIsMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);

  const timeRef = useRef(0);
  const lastFrameTsRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);

  // Load poster image if available
  useEffect(() => {
    imageRef.current = null;
    timeRef.current = 0;
    setCurrentTime(0);
    milestoneSentRef.current.clear();
    setIsPlaying(autoPlay);

    if (movie.posterUrl) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.src = movie.posterUrl;
      img.onload = () => {
        imageRef.current = img;
      };
    }
  }, [movie.id, movie.posterUrl, autoPlay]);

  // Procedural Web Audio API atmospheric score
  const stopAudio = useCallback(() => {
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
      masterGainRef.current = null;
    }
  }, []);

  const startAudio = useCallback(() => {
    if (audioCtxRef.current) return;
    try {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      const master = ctx.createGain();
      master.gain.value = isMuted ? 0 : 0.14;
      master.connect(ctx.destination);

      // Genre-tailored chord frequencies (Hz)
      const isSciFi = movie.genres.includes('Фантастика');
      const isNoir = movie.genres.includes('Триллер') || movie.genres.includes('Детектив');
      const freqs = isSciFi
        ? [65.41, 98.0, 146.83, 196.0] // C2, G2, D3, G3 (open cosmic fifths)
        : isNoir
        ? [58.27, 87.31, 138.59, 174.61] // Bb1, F2, C#3, F3 (minor suspense)
        : [73.42, 110.0, 164.81, 220.0]; // D2, A2, E3, A3 (warm chamber)

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 520;
      filter.connect(master);

      freqs.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const oscGain = ctx.createGain();
        osc.type = idx === 0 ? 'sawtooth' : 'sine';
        osc.frequency.value = f;
        oscGain.gain.value = idx === 0 ? 0.22 : 0.18;
        osc.connect(oscGain);
        oscGain.connect(filter);
        osc.start();
      });

      // Slow breathing LFO on filter cutoff
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.value = 0.22;
      lfoGain.gain.value = 260;
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);
      lfo.start();

      audioCtxRef.current = ctx;
      masterGainRef.current = master;
    } catch {
      // Ignore if AudioContext blocked
    }
  }, [isMuted, movie.genres]);

  useEffect(() => {
    if (masterGainRef.current && audioCtxRef.current) {
      masterGainRef.current.gain.setTargetAtTime(
        isMuted ? 0 : 0.14,
        audioCtxRef.current.currentTime,
        0.08
      );
    }
  }, [isMuted]);

  useEffect(() => {
    if (isPlaying) {
      startAudio();
    } else {
      stopAudio();
    }
    return () => stopAudio();
  }, [isPlaying, startAudio, stopAudio]);

  // Canvas 2D Cinematic Renderer
  const drawFrame = useCallback(
    (tSec: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const w = canvas.width;
      const h = canvas.height;
      const progress = Math.min(1, tSec / TRAILER_DURATION_SEC);
      const act = Math.min(3, Math.floor(tSec / 6)); // 4 acts x 6 sec
      const actProgress = (tSec % 6) / 6;

      // Base dark backdrop
      ctx.fillStyle = '#070709';
      ctx.fillRect(0, 0, w, h);

      // Background ambient gradient + Ken Burns image layer
      const img = imageRef.current;
      if (img) {
        const scale = 1.08 + progress * 0.14;
        const panX = Math.sin(tSec * 0.35) * 24;
        const panY = Math.cos(tSec * 0.25) * 16;
        const drawW = w * scale;
        const drawH = (img.height / img.width) * drawW;
        ctx.save();
        ctx.globalAlpha = act === 3 ? Math.max(0.25, 0.72 - actProgress * 0.4) : 0.68;
        ctx.drawImage(img, (w - drawW) / 2 + panX, (h - drawH) / 2 + panY, drawW, drawH);
        ctx.restore();
      } else {
        // Rich procedural gradient + geometric cinema motif when no raster poster
        const grad = ctx.createRadialGradient(
          w * (0.45 + Math.sin(tSec * 0.3) * 0.15),
          h * 0.45,
          40,
          w * 0.5,
          h * 0.5,
          w * 0.75
        );
        grad.addColorStop(0, movie.artStyle.accentColor + '55');
        grad.addColorStop(0.55, '#0f172a');
        grad.addColorStop(1, '#050507');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);

        // Animated geometric motif
        ctx.save();
        ctx.translate(w / 2, h / 2);
        ctx.rotate(tSec * 0.08);
        ctx.strokeStyle = movie.artStyle.accentColor + '66';
        ctx.lineWidth = 1.5;
        for (let r = 70; r <= 240; r += 45) {
          ctx.beginPath();
          ctx.arc(0, 0, r + Math.sin(tSec + r) * 6, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Floating atmospheric dust / star particles
      ctx.save();
      for (let i = 0; i < 36; i++) {
        const px = ((i * 97 + tSec * (14 + (i % 5) * 6)) % (w + 40)) - 20;
        const py = ((i * 53 + Math.sin(tSec * 0.7 + i) * 28) % h + h) % h;
        const radius = 0.9 + (i % 3) * 0.7;
        ctx.fillStyle = `rgba(255, 255, 255, ${0.15 + (i % 4) * 0.12})`;
        ctx.beginPath();
        ctx.arc(px, py, radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Cinematic vignette
      const vig = ctx.createRadialGradient(w / 2, h / 2, w * 0.2, w / 2, h / 2, w * 0.72);
      vig.addColorStop(0, 'rgba(0,0,0,0.05)');
      vig.addColorStop(1, 'rgba(0,0,0,0.82)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, w, h);

      // Smooth fade at act boundaries
      const fadeAlpha =
        actProgress < 0.12
          ? actProgress / 0.12
          : actProgress > 0.88
          ? (1 - actProgress) / 0.12
          : 1;

      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, fadeAlpha));
      ctx.textAlign = 'center';

      if (act === 0) {
        // Act 1: Studio & Director
        ctx.fillStyle = '#F2B705';
        ctx.font = '600 13px "IBM Plex Mono", monospace';
        ctx.fillText('КИНОРЕК ОРИГИНАЛЬНЫЙ ТРЕЙЛЕР', w / 2, h * 0.43);

        ctx.fillStyle = '#F5F4F0';
        ctx.font = '600 30px "Playfair Display", Georgia, serif';
        ctx.fillText(`Фильм режиссёра ${movie.director}`, w / 2, h * 0.53);

        ctx.fillStyle = '#A1A1AA';
        ctx.font = '400 14px "Manrope", sans-serif';
        ctx.fillText(`${movie.country} · ${movie.genres.join(' / ')}`, w / 2, h * 0.61);
      } else if (act === 1) {
        // Act 2: Synopsis dramatic quote
        ctx.fillStyle = '#F2B705';
        ctx.font = '500 12px "IBM Plex Mono", monospace';
        ctx.fillText(movie.tags.slice(0, 3).join('  ·  ').toUpperCase(), w / 2, h * 0.36);

        ctx.fillStyle = '#F5F4F0';
        ctx.font = '500 22px "Playfair Display", Georgia, serif';
        const lines = wrapTextLines(ctx, movie.synopsis, w * 0.72).slice(0, 3);
        lines.forEach((line, idx) => {
          ctx.fillText(line, w / 2, h * 0.48 + idx * 32);
        });
      } else if (act === 2) {
        // Act 3: Cast & Critical Acclaim
        ctx.fillStyle = '#A1A1AA';
        ctx.font = '500 13px "IBM Plex Mono", monospace';
        ctx.fillText('В ГЛАВНЫХ РОЛЯХ', w / 2, h * 0.40);

        ctx.fillStyle = '#FFFFFF';
        ctx.font = '600 26px "Playfair Display", Georgia, serif';
        ctx.fillText(movie.cast.join('  ·  '), w / 2, h * 0.50);

        ctx.fillStyle = '#F2B705';
        ctx.font = '600 14px "IBM Plex Mono", monospace';
        ctx.fillText(`IMDb ${movie.imdbRating}  ·  ${movie.durationMin} МИН  ·  ${movie.ageRating}+`, w / 2, h * 0.60);
      } else {
        // Act 4: Final Title Card
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '700 40px "Playfair Display", Georgia, serif';
        ctx.fillText(movie.title, w / 2, h * 0.48);

        ctx.fillStyle = '#D4D4D8';
        ctx.font = '400 15px "IBM Plex Mono", monospace';
        ctx.fillText(`${movie.originalTitle} · ${movie.year}`, w / 2, h * 0.57);

        ctx.fillStyle = '#F2B705';
        ctx.font = '600 12px "IBM Plex Mono", monospace';
        ctx.fillText('ДОСТУПНО ДЛЯ ПРОСМОТРА В КИНОРЕК', w / 2, h * 0.66);
      }
      ctx.restore();

      // Anamorphic 2.39:1 letterbox cinema bars
      const barH = Math.round(h * 0.11);
      ctx.fillStyle = '#050507';
      ctx.fillRect(0, 0, w, barH);
      ctx.fillRect(0, h - barH, w, barH);
    },
    [movie]
  );

  // Animation loop
  useEffect(() => {
    drawFrame(timeRef.current);

    if (!isPlaying) {
      lastFrameTsRef.current = null;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      return;
    }

    const tick = (ts: number) => {
      if (lastFrameTsRef.current === null) {
        lastFrameTsRef.current = ts;
      }
      const dt = (ts - lastFrameTsRef.current) / 1000;
      lastFrameTsRef.current = ts;

      let nextTime = timeRef.current + dt;
      if (nextTime >= TRAILER_DURATION_SEC) {
        nextTime = TRAILER_DURATION_SEC;
        timeRef.current = nextTime;
        setCurrentTime(nextTime);
        drawFrame(nextTime);
        setIsPlaying(false);
        if (!milestoneSentRef.current.has(100)) {
          milestoneSentRef.current.add(100);
          onMilestoneProgress?.(1.0);
        }
        return;
      }

      timeRef.current = nextTime;
      setCurrentTime(nextTime);
      drawFrame(nextTime);

      const pct = (nextTime / TRAILER_DURATION_SEC) * 100;
      if (pct >= 25 && !milestoneSentRef.current.has(25)) {
        milestoneSentRef.current.add(25);
        onMilestoneProgress?.(0.35);
      } else if (pct >= 65 && !milestoneSentRef.current.has(65)) {
        milestoneSentRef.current.add(65);
        onMilestoneProgress?.(0.75);
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [isPlaying, drawFrame, onMilestoneProgress]);

  const handleSeek = (valSec: number) => {
    timeRef.current = valSec;
    setCurrentTime(valSec);
    drawFrame(valSec);
  };

  const handleReplay = () => {
    timeRef.current = 0;
    setCurrentTime(0);
    setIsPlaying(true);
  };

  const handleFullscreen = () => {
    const el = containerRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else {
      void el.requestFullscreen?.();
    }
  };

  const formatTime = (sec: number) => {
    const s = Math.floor(sec);
    return `0:${s < 10 ? '0' : ''}${s}`;
  };

  return (
    <div
      ref={containerRef}
      className="relative overflow-hidden bg-black text-white select-none"
    >
      <canvas
        ref={canvasRef}
        width={960}
        height={500}
        onClick={() => setIsPlaying(p => !p)}
        className="block aspect-[16/9] w-full cursor-pointer object-cover"
      />

      {/* Center Play Overlay when paused */}
      {!isPlaying && (
        <button
          type="button"
          onClick={() => {
            if (currentTime >= TRAILER_DURATION_SEC) handleReplay();
            else setIsPlaying(true);
          }}
          aria-label="Запустить трейлер"
          className="absolute left-1/2 top-1/2 flex h-16 w-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-[#F2B705] text-zinc-950 shadow-xl transition-transform hover:scale-105"
        >
          {currentTime >= TRAILER_DURATION_SEC ? (
            <RotateCcw className="h-6 w-6" />
          ) : (
            <Play className="ml-0.5 h-7 w-7 fill-current" />
          )}
        </button>
      )}

      {/* Bottom Transport Controls */}
      <div className="border-t border-white/10 bg-zinc-950/95 px-4 py-2.5 sm:px-6">
        <div className="mb-2 flex items-center gap-3">
          <input
            type="range"
            min={0}
            max={TRAILER_DURATION_SEC}
            step={0.1}
            value={currentTime}
            onChange={e => handleSeek(Number(e.target.value))}
            aria-label="Шкала времени трейлера"
            className="recsys-slider w-full bg-zinc-800"
          />
        </div>

        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                if (currentTime >= TRAILER_DURATION_SEC) handleReplay();
                else setIsPlaying(p => !p);
              }}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#F2B705] px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-amber-400"
            >
              {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 fill-current" />}
              <span>{isPlaying ? 'Пауза' : currentTime >= TRAILER_DURATION_SEC ? 'Повтор' : 'Трейлер'}</span>
            </button>

            <button
              type="button"
              onClick={() => setIsMuted(m => !m)}
              aria-label={isMuted ? 'Включить звук' : 'Выключить звук'}
              className="rounded-md border border-zinc-800 p-1.5 text-zinc-300 hover:bg-zinc-900 hover:text-white"
            >
              {isMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>

            <span className="font-mono-code text-xs text-zinc-400 tabular-nums">
              {formatTime(currentTime)} / {formatTime(TRAILER_DURATION_SEC)}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden font-mono-code text-[11px] text-zinc-500 sm:inline">
              2.39:1 ANAMORPHIC · WEBAUDIO SCORE
            </span>
            <button
              type="button"
              onClick={handleFullscreen}
              aria-label="На весь экран"
              className="rounded-md border border-zinc-800 p-1.5 text-zinc-300 hover:bg-zinc-900 hover:text-white"
            >
              <Maximize2 className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
