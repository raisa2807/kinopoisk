import { useState } from 'react';
import { Film } from 'lucide-react';
import type { Movie } from '../shared/types';

interface MoviePosterProps {
  movie: Movie;
  className?: string;
}

export function MoviePoster({ movie, className = '' }: MoviePosterProps) {
  const [imgError, setImgError] = useState(false);

  if (movie.posterUrl && !imgError) {
    return (
      <div className={`relative overflow-hidden bg-slate-900 ${className}`}>
        <img
          src={movie.posterUrl}
          alt={`Кадр из фильма «${movie.title}» (${movie.year})`}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden bg-gradient-to-br ${movie.artStyle.bgGradient} ${className}`}
    >
      <svg viewBox="0 0 240 320" className="h-full w-full opacity-55" aria-hidden="true">
        {movie.artStyle.motif === 'orbit' && (
          <g fill="none" stroke={movie.artStyle.accentColor} strokeWidth="1.2">
            <circle cx="120" cy="140" r="88" strokeOpacity="0.45" />
            <circle cx="120" cy="140" r="56" strokeOpacity="0.7" />
            <ellipse cx="120" cy="140" rx="108" ry="34" transform="rotate(-22 120 140)" strokeOpacity="0.8" />
            <circle cx="176" cy="116" r="6" fill={movie.artStyle.accentColor} />
          </g>
        )}
        {movie.artStyle.motif === 'spiral' && (
          <g fill="none" stroke={movie.artStyle.accentColor} strokeWidth="1.2">
            <circle cx="120" cy="145" r="22" />
            <circle cx="120" cy="145" r="44" strokeDasharray="4 6" />
            <circle cx="120" cy="145" r="68" strokeOpacity="0.6" />
            <circle cx="120" cy="145" r="94" strokeDasharray="2 8" strokeOpacity="0.45" />
            <line x1="120" y1="20" x2="120" y2="270" strokeOpacity="0.25" />
            <line x1="20" y1="145" x2="220" y2="145" strokeOpacity="0.25" />
          </g>
        )}
        {movie.artStyle.motif === 'waves' && (
          <g fill="none" stroke={movie.artStyle.accentColor} strokeWidth="1.3">
            {[0, 1, 2, 3, 4, 5].map(idx => (
              <path
                key={idx}
                d={`M 0 ${110 + idx * 22} Q 60 ${90 + idx * 22}, 120 ${110 + idx * 22} T 240 ${110 + idx * 22}`}
                strokeOpacity={0.85 - idx * 0.1}
              />
            ))}
          </g>
        )}
        {movie.artStyle.motif === 'monolith' && (
          <g fill="none" stroke={movie.artStyle.accentColor} strokeWidth="1.2">
            <rect x="76" y="48" width="88" height="192" strokeOpacity="0.75" />
            <rect x="92" y="68" width="56" height="152" strokeOpacity="0.4" />
            <line x1="24" y1="240" x2="216" y2="240" strokeOpacity="0.6" />
          </g>
        )}
        {movie.artStyle.motif === 'frame' && (
          <g fill="none" stroke={movie.artStyle.accentColor} strokeWidth="1.2">
            <rect x="30" y="54" width="180" height="140" strokeOpacity="0.7" />
            <rect x="52" y="72" width="136" height="104" strokeOpacity="0.4" />
            <line x1="30" y1="124" x2="210" y2="124" strokeOpacity="0.3" />
          </g>
        )}
        {movie.artStyle.motif === 'prism' && (
          <g fill="none" stroke={movie.artStyle.accentColor} strokeWidth="1.2">
            <polygon points="120,44 202,216 38,216" strokeOpacity="0.75" />
            <polygon points="120,84 172,196 68,196" strokeOpacity="0.45" />
          </g>
        )}
        {movie.artStyle.motif === 'horizon' && (
          <g fill="none" stroke={movie.artStyle.accentColor} strokeWidth="1.2">
            <path d="M 10 210 L 76 112 L 126 164 L 170 96 L 230 210" strokeOpacity="0.8" />
            <line x1="10" y1="210" x2="230" y2="210" strokeOpacity="0.4" />
            <circle cx="170" cy="64" r="14" strokeOpacity="0.6" />
          </g>
        )}
        {movie.artStyle.motif === 'grid' && (
          <g fill="none" stroke={movie.artStyle.accentColor} strokeWidth="1">
            {[40, 80, 120, 160, 200].map(x => (
              <line key={x} x1={x} y1="30" x2={x} y2="250" strokeOpacity="0.35" />
            ))}
            {[60, 110, 160, 210].map(y => (
              <line key={y} x1="20" y1={y} x2="220" y2={y} strokeOpacity="0.35" />
            ))}
          </g>
        )}
      </svg>
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
      <div className="absolute left-3 top-3 flex items-center gap-1.5 font-mono-code text-[11px] text-white/70">
        <Film className="h-3.5 w-3.5" />
        <span>{movie.year}</span>
      </div>
    </div>
  );
}
