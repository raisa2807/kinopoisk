import { useEffect, useRef, useState } from 'react';
import Hls from 'hls.js';
import { AlertCircle, Film, RotateCcw } from 'lucide-react';
import type { Movie } from '../shared/types';
import { TrailerPlayer } from './TrailerPlayer';

interface KinopoiskVideoPlayerProps {
  src: string;
  title: string;
  posterUrl?: string;
  autoPlay?: boolean;
  fallbackMovie?: Movie;
  onMilestoneProgress?: (ratio: number) => void;
}

export function KinopoiskVideoPlayer({
  src,
  title,
  posterUrl,
  autoPlay = true,
  fallbackMovie,
  onMilestoneProgress,
}: KinopoiskVideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const reportedRef = useRef(0);
  const [streamError, setStreamError] = useState<string | null>(null);
  const [useSyntheticFallback, setUseSyntheticFallback] = useState(false);
  const [retryCount, setRetryCount] = useState(0);

  const isHlsSource = src.startsWith('/api/v1/kinopoisk/trailer/');
  const isYoutubeSource = src.startsWith('https://www.youtube.com/embed/');

  useEffect(() => {
    setStreamError(null);
    setUseSyntheticFallback(false);
    reportedRef.current = 0;

    if (!isHlsSource) return;
    const video = videoRef.current;
    if (!video) return;

    let cancelled = false;
    let hlsInstance: Hls | null = null;
    let retriedOnce = false;

    const diagnoseHttpError = async () => {
      try {
        const res = await fetch(src, { credentials: 'same-origin' });
        if (!res.ok) {
          let detail = `Код ответа сервера: ${res.status}`;
          try {
            const j = (await res.json()) as { error?: string };
            if (j.error) detail = `${j.error} (HTTP ${res.status})`;
          } catch {
            // Non-JSON response
          }
          if (!cancelled) setStreamError(detail);
          return;
        }
      } catch {
        // Network error
      }
      if (!cancelled) {
        setStreamError('Не удалось загрузить видеопоток Кинопоиска. Проверьте сеть или повторите попытку.');
      }
    };

    if (Hls.isSupported()) {
      const hls = new Hls({
        enableWorker: true,
        lowLatencyMode: false,
        capLevelToPlayerSize: true,
        maxMaxBufferLength: 15,
        manifestLoadingTimeOut: 15000,
        fragLoadingTimeOut: 20000,
      });
      hlsInstance = hls;
      hls.loadSource(src);
      hls.attachMedia(video);
      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        if (autoPlay) {
          void video.play().catch(() => {
            // Browser autoplay policy may require mute or click
          });
        }
      });
      hls.on(Hls.Events.ERROR, (_evt, data) => {
        if (!data.fatal) return;
        if (data.type === Hls.ErrorTypes.NETWORK_ERROR && !retriedOnce) {
          retriedOnce = true;
          hls.startLoad();
          return;
        }
        hls.destroy();
        void diagnoseHttpError();
      });

      return () => {
        cancelled = true;
        hlsInstance?.destroy();
      };
    }

    if (video.canPlayType('application/vnd.apple.mpegurl')) {
      video.src = src;
      if (autoPlay) {
        void video.play().catch(() => {
          // Ignore autoplay block
        });
      }
      return () => {
        cancelled = true;
      };
    }

    setStreamError('Ваш браузер не поддерживает воспроизведение HLS-потока.');
    return () => {
      cancelled = true;
    };
  }, [src, isHlsSource, autoPlay, retryCount]);

  if (useSyntheticFallback && fallbackMovie) {
    return (
      <TrailerPlayer
        movie={fallbackMovie}
        autoPlay={autoPlay}
        onMilestoneProgress={onMilestoneProgress}
      />
    );
  }

  if (streamError || (!isHlsSource && !isYoutubeSource)) {
    return (
      <div className="flex aspect-video w-full flex-col items-center justify-center gap-4 rounded-xl border border-zinc-800 bg-zinc-950 p-6 text-center">
        <div className="flex h-11 w-11 items-center justify-center rounded-full bg-amber-500/10 text-[#F2B705]">
          <AlertCircle className="h-5 w-5" />
        </div>
        <div className="max-w-md space-y-1.5">
          <div className="text-sm font-semibold text-zinc-100">
            Трейлер Кинопоиска пока не загрузился
          </div>
          <p className="text-xs leading-relaxed text-zinc-400">
            {streamError ?? 'Видеопоток этого трейлера временно недоступен на сервере Кинопоиска.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={() => setRetryCount(c => c + 1)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#F2B705] px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-amber-400"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Повторить загрузку</span>
          </button>
          {fallbackMovie && (
            <button
              type="button"
              onClick={() => setUseSyntheticFallback(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800"
            >
              <Film className="h-3.5 w-3.5" />
              <span>Открыть резервный плеер (2.39:1)</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  if (isYoutubeSource) {
    return (
      <div className="overflow-hidden rounded-xl bg-black">
        <iframe
          src={src}
          title={`Трейлер ${title}`}
          className="aspect-video w-full"
          referrerPolicy="strict-origin-when-cross-origin"
          sandbox="allow-scripts allow-same-origin allow-presentation allow-popups"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
        />
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl bg-black">
      <video
        ref={videoRef}
        controls
        playsInline
        poster={posterUrl}
        aria-label={`Трейлер ${title}`}
        onError={() => {
          if (!streamError) {
            setStreamError('Ошибка воспроизведения видеопотока в плеере.');
          }
        }}
        onTimeUpdate={e => {
          const el = e.currentTarget;
          if (!el.duration || el.duration <= 0) return;
          const ratio = el.currentTime / el.duration;
          if (ratio >= 0.5 && reportedRef.current < 0.5) {
            reportedRef.current = 0.5;
            onMilestoneProgress?.(0.5);
          } else if (ratio >= 0.85 && reportedRef.current < 0.85) {
            reportedRef.current = 0.85;
            onMilestoneProgress?.(0.85);
          }
        }}
        className="aspect-video w-full bg-black"
      />
    </div>
  );
}
