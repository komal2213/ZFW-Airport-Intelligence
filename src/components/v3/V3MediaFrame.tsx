import { useState } from 'react';

interface V3MediaFrameProps {
  imageSrc: string;
  alt: string;
  eyebrow?: string;
  title?: string;
  caption?: string;
  className?: string;
  aspectClassName?: string;
  showScrim?: boolean;
}

export function V3MediaFrame({
  imageSrc,
  alt,
  eyebrow,
  title,
  caption,
  className = '',
  aspectClassName = 'h-full w-full',
  showScrim = true,
}: V3MediaFrameProps) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div
      className={`relative overflow-hidden rounded-xl border border-[#E5DEC9] bg-[#132030] ${aspectClassName} ${className}`}
    >
      {!imgFailed ? (
        <img
          src={imageSrc}
          alt={alt}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <div
          className="flex h-full w-full items-center justify-center p-4 text-center text-xs text-[#F7F3EC]"
          style={{
            background:
              'radial-gradient(circle at 28% 25%, rgba(177, 138, 74, 0.22), transparent 55%), linear-gradient(135deg, #132030 0%, #22354A 60%, #5A435C 100%)',
          }}
        >
          <div>
            <p className="font-heading text-sm font-semibold text-white">{title || alt}</p>
            <p className="mt-0.5 text-xs text-[#F7F3EC]/80">ZFW Visual Archive</p>
          </div>
        </div>
      )}

      {showScrim && (eyebrow || title || caption) && (
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(19,32,48,0.06) 0%, rgba(19,32,48,0.42) 52%, rgba(19,32,48,0.86) 100%)',
          }}
        />
      )}

      {(eyebrow || title || caption) && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 p-3.5 text-white">
          {eyebrow && (
            <p className="font-heading text-xs font-medium text-[#D8BC87]">{eyebrow}</p>
          )}
          {title && (
            <p className="font-heading text-[15px] font-semibold leading-snug tracking-[-0.015em] text-white">
              {title}
            </p>
          )}
          {caption && (
            <p className="mt-0.5 text-xs leading-snug text-[#F7F3EC]/85">{caption}</p>
          )}
        </div>
      )}
    </div>
  );
}
