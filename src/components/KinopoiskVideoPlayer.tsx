import { useEffect, useRef, useState } from 'react';
import Hls from 'hls.js';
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
  const [streamError, setStreamError] = useState(false);

  const isHlsSource = src.startsWith('/api/v1/kinopoisk/trailer/');
  const isYoutubeSource = src.startsWith('https://www.youtube.com/embed/');

  useEffect(() => {
    setStreamError(false);
    reportedRef.current = 0;

    if (!isHlsSource) return;
    const video = videoRef.current;
    if (!video) return;

    if (Hls.isSupported()) {
      const hls = new Hls({
        enableWorker: true,
        lowLatencyMode: false,
      });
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
        if (data.fatal) {
          hls.destroy();
          setStreamError(true);
        }
      });

      return () => {
        hls.destroy();
      };
    }

    if (video.canPlayType('application/vnd.apple.mpegurl')) {
      video.src = src;
      if (autoPlay) {
        void video.play().catch(() => {
          // Ignore autoplay block
        });
      }
      return;
    }

    setStreamError(true);
  }, [src, isHlsSource, autoPlay]);

  if (streamError || (!isHlsSource && !isYoutubeSource)) {
    if (fallbackMovie) {
      return (
        <TrailerPlayer
          movie={fallbackMovie}
          autoPlay={autoPlay}
          onMilestoneProgress={onMilestoneProgress}
        />
      );
    }
    return (
      <div className="flex aspect-video w-full items-center justify-center rounded-xl border border-zinc-800 bg-zinc-950 p-6 text-center text-xs text-zinc-400">
        Видеопоток этого трейлера временно недоступен на сервере Кинопоиска. Импортируйте фильм в
        каталог для просмотра во встроенном плеере.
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
        onError={() => setStreamError(true)}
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
