'use client';

import React, { useState, useEffect } from 'react';
import { Download, ExternalLink, X, ZoomIn, MessageSquare } from 'lucide-react';
import { ImageSearchResult } from '@/lib/api';

function getDisplaySource(img: ImageSearchResult): string {
  if (img.source && img.source.trim()) return img.source.replace(/^www\./i, '');
  try {
    const u = new URL(img.link || img.image_url);
    return u.hostname.replace(/^www\./i, '');
  } catch {
    return 'web';
  }
}

export async function downloadSearchImage(img: ImageSearchResult): Promise<void> {
  const candidates = [img.image_url, img.thumbnail_url].filter(Boolean);
  for (const url of candidates) {
    try {
      const resp = await fetch(url);
      if (!resp.ok) continue;
      const blob = await resp.blob();
      const objUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const safeName =
        (img.title || 'vidyai_image')
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '_')
          .slice(0, 48) || 'vidyai_image';
      const ext = blob.type.includes('png')
        ? 'png'
        : blob.type.includes('webp')
        ? 'webp'
        : 'jpg';
      a.href = objUrl;
      a.download = `${safeName}.${ext}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(objUrl);
      return;
    } catch {
      // CORS-blocked hotlink — try next URL or open original page
    }
  }
  window.open(img.image_url || img.link, '_blank', 'noopener,noreferrer');
}

interface ImageLightboxProps {
  image: ImageSearchResult | null;
  onClose: () => void;
  onAskAi?: (img: ImageSearchResult) => void;
}

export const ImageLightbox: React.FC<ImageLightboxProps> = ({
  image,
  onClose,
  onAskAi,
}) => {
  const [src, setSrc] = useState<string>('');
  const [triedFallback, setTriedFallback] = useState<boolean>(false);
  const [downloading, setDownloading] = useState<boolean>(false);

  useEffect(() => {
    if (image) {
      setSrc(image.image_url || image.thumbnail_url);
      setTriedFallback(false);
    }
  }, [image]);

  useEffect(() => {
    if (!image) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [image, onClose]);

  if (!image) return null;

  const sourceLabel = getDisplaySource(image);

  const handleDownload = async () => {
    setDownloading(true);
    try {
      await downloadSearchImage(image);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[140] bg-[#1F1E1D]/85 backdrop-blur-xs flex items-center justify-center p-4 animate-fadeIn"
      role="dialog"
      aria-modal="true"
      aria-label={image.title || 'Image preview'}
      onClick={onClose}
    >
      <button
        type="button"
        onClick={onClose}
        className="absolute top-4 right-4 p-2 rounded-full bg-white/15 hover:bg-white/25 text-white transition-colors"
        aria-label="Close image preview"
      >
        <X className="w-5 h-5" />
      </button>

      <div
        className="max-w-4xl w-full max-h-[92vh] bg-[#FAF9F5] border border-[#E5E3DC] rounded-2xl overflow-hidden shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex-1 min-h-0 bg-[#1F1E1D]/95 flex items-center justify-center p-3 overflow-hidden">
          <img
            src={src}
            alt={image.title || 'Educational image'}
            referrerPolicy="no-referrer"
            onError={() => {
              if (!triedFallback && image.thumbnail_url && image.thumbnail_url !== src) {
                setTriedFallback(true);
                setSrc(image.thumbnail_url);
              }
            }}
            className="max-w-full max-h-[68vh] object-contain rounded-lg"
          />
        </div>

        <div className="px-4 py-3 bg-white border-t border-[#E5E3DC] flex flex-wrap items-center justify-between gap-2.5">
          <div className="min-w-0 flex-1">
            <p className="text-xs sm:text-sm font-bold text-[#1F1E1D] line-clamp-1">
              {image.title || 'Reference Image'}
            </p>
            <a
              href={image.link || image.image_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[11px] text-[#6B6862] hover:text-[#C96442] transition-colors mt-0.5"
            >
              <span>Source: {sourceLabel}</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleDownload}
              disabled={downloading}
              className="px-3 py-1.5 rounded-xl bg-[#F3F1EC] hover:bg-[#EAE7DF] border border-[#E5E3DC] text-[#1F1E1D] text-xs font-bold flex items-center gap-1.5 transition-colors disabled:opacity-60"
            >
              <Download className="w-3.5 h-3.5 text-[#C96442]" />
              <span>{downloading ? 'Saving...' : 'Download'}</span>
            </button>

            {onAskAi && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onAskAi(image);
                }}
                className="px-3 py-1.5 rounded-xl bg-[#C96442] hover:bg-[#B55535] text-white text-xs font-bold flex items-center gap-1.5 transition-colors"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>Ask AI about this image</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

interface ChatImageTileProps {
  image: ImageSearchResult;
  onSelect: (img: ImageSearchResult) => void;
  onFail: () => void;
}

const ChatImageTile: React.FC<ChatImageTileProps> = ({ image, onSelect, onFail }) => {
  const [src, setSrc] = useState<string>(image.image_url || image.thumbnail_url);
  const [triedFallback, setTriedFallback] = useState<boolean>(false);
  const sourceLabel = getDisplaySource(image);

  return (
    <button
      type="button"
      onClick={() => onSelect(image)}
      className="group relative rounded-xl overflow-hidden border border-[#E5E3DC] bg-[#F3F1EC] hover:border-[#C96442]/60 hover:shadow-md transition-all text-left flex flex-col"
      title={image.title || 'Click to view full size'}
    >
      <div className="relative w-full aspect-[4/3] bg-[#FAF9F5] overflow-hidden">
        <img
          src={src}
          alt={image.title || 'Educational reference image'}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => {
            if (!triedFallback && image.thumbnail_url && image.thumbnail_url !== src) {
              setTriedFallback(true);
              setSrc(image.thumbnail_url);
            } else {
              onFail();
            }
          }}
          className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
        />
        <span className="absolute top-1.5 right-1.5 p-1 rounded-lg bg-[#1F1E1D]/60 text-white opacity-0 group-hover:opacity-100 transition-opacity">
          <ZoomIn className="w-3 h-3" />
        </span>
      </div>
      <div className="px-2 py-1.5 bg-white border-t border-[#F3F1EC] flex items-center justify-between gap-1">
        <span className="text-[10px] text-[#6B6862] truncate">
          Source: {sourceLabel}
        </span>
      </div>
    </button>
  );
};

interface ChatImageGridProps {
  images?: ImageSearchResult[];
  query?: string;
}

export const ChatImageGrid: React.FC<ChatImageGridProps> = ({ images, query }) => {
  const [failedKeys, setFailedKeys] = useState<Set<string>>(() => new Set());
  const [selected, setSelected] = useState<ImageSearchResult | null>(null);

  if (!images || images.length === 0) return null;

  const visible = images.filter(
    (img, idx) => !failedKeys.has(`${img.image_url}_${idx}`)
  );

  if (visible.length === 0) return null;

  return (
    <div className="mb-3 space-y-1.5">
      {query && (
        <p className="text-[10px] font-bold uppercase tracking-wider text-[#949088]">
          Images for &ldquo;{query}&rdquo;
        </p>
      )}
      <div className="grid grid-cols-2 gap-2 max-w-xl">
        {images.slice(0, 4).map((img, idx) => {
          const key = `${img.image_url}_${idx}`;
          if (failedKeys.has(key)) return null;
          return (
            <ChatImageTile
              key={key}
              image={img}
              onSelect={setSelected}
              onFail={() => {
                setFailedKeys((prev) => {
                  const next = new Set(prev);
                  next.add(key);
                  return next;
                });
              }}
            />
          );
        })}
      </div>

      <ImageLightbox image={selected} onClose={() => setSelected(null)} />
    </div>
  );
};
