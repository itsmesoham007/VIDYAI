'use client';

import React, { useState, useEffect } from 'react';
import {
  Search,
  Images,
  Loader2,
  ShieldCheck,
  ExternalLink,
  MessageSquare,
  Download,
  ZoomIn,
  X,
  AlertCircle,
} from 'lucide-react';
import { api, ImageSearchResult } from '@/lib/api';
import { ImageLightbox, downloadSearchImage } from '@/components/ChatImageGrid';

const QUICK_SEARCHES = [
  'Human heart labeled diagram',
  'Water cycle diagram',
  'Taj Mahal Agra',
  'Plant cell labeled diagram',
  'Solar system planets',
  'Harappan civilization town planning',
];

function getProviderBadge(provider: string): string {
  switch (provider) {
    case 'serper':
      return 'Google Images';
    case 'wikimedia':
      return 'Wikimedia Commons';
    case 'wikipedia':
      return 'Wikipedia Images';
    default:
      return 'Safe Search';
  }
}

function getSourceDomain(img: ImageSearchResult): string {
  if (img.source && img.source.trim()) return img.source.replace(/^www\./i, '');
  try {
    return new URL(img.link || img.image_url).hostname.replace(/^www\./i, '');
  } catch {
    return 'web';
  }
}

interface SearchCardProps {
  image: ImageSearchResult;
  onZoom: (img: ImageSearchResult) => void;
  onAskAi?: (img: ImageSearchResult) => void;
  onFail: () => void;
}

const SearchResultCard: React.FC<SearchCardProps> = ({
  image,
  onZoom,
  onAskAi,
  onFail,
}) => {
  const [src, setSrc] = useState<string>(image.image_url || image.thumbnail_url);
  const [triedFallback, setTriedFallback] = useState<boolean>(false);
  const [downloading, setDownloading] = useState<boolean>(false);
  const sourceDomain = getSourceDomain(image);

  const handleDownload = async (e: React.MouseEvent) => {
    e.stopPropagation();
    setDownloading(true);
    try {
      await downloadSearchImage(image);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="group bg-white border border-[#E5E3DC] hover:border-[#C96442]/50 rounded-2xl overflow-hidden shadow-2xs hover:shadow-md transition-all flex flex-col">
      <div
        onClick={() => onZoom(image)}
        className="relative w-full aspect-[4/3] bg-[#F3F1EC] overflow-hidden cursor-zoom-in"
      >
        <img
          src={src}
          alt={image.title || 'Educational image'}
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
        <span className="absolute top-2 right-2 px-2 py-1 rounded-lg bg-[#1F1E1D]/65 text-white text-[10px] font-bold inline-flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          <ZoomIn className="w-3 h-3" />
          <span>Preview</span>
        </span>
      </div>

      <div className="p-3 flex-1 flex flex-col justify-between gap-2.5">
        <div className="min-w-0">
          <p className="text-xs font-bold text-[#1F1E1D] line-clamp-2 leading-snug">
            {image.title || 'Educational Reference'}
          </p>
          <a
            href={image.link || image.image_url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[10px] text-[#6B6862] hover:text-[#C96442] mt-1 transition-colors"
          >
            <span className="truncate max-w-[180px]">Source: {sourceDomain}</span>
            <ExternalLink className="w-2.5 h-2.5 shrink-0" />
          </a>
        </div>

        <div className="flex items-center gap-1.5 pt-2 border-t border-[#F3F1EC]">
          <button
            type="button"
            onClick={handleDownload}
            disabled={downloading}
            className="px-2.5 py-1.5 rounded-lg bg-[#F3F1EC] hover:bg-[#EAE7DF] border border-[#E5E3DC] text-[#1F1E1D] text-[11px] font-bold flex items-center gap-1 transition-colors disabled:opacity-60"
            title="Download image"
          >
            <Download className="w-3 h-3 text-[#C96442]" />
            <span>{downloading ? '...' : 'Save'}</span>
          </button>

          {onAskAi && (
            <button
              type="button"
              onClick={() => onAskAi(image)}
              className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#C96442] hover:bg-[#B55535] text-white text-[11px] font-bold flex items-center justify-center gap-1 transition-colors"
            >
              <MessageSquare className="w-3 h-3 shrink-0" />
              <span className="truncate">Ask AI</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export interface ImageSearchProps {
  grade: number;
  subject: string;
  mode?: 'page' | 'modal';
  onAskAiAboutImage?: (image: ImageSearchResult, insertIntoActiveChat: boolean) => void;
  onClose?: () => void;
}

export const ImageSearch: React.FC<ImageSearchProps> = ({
  grade,
  subject,
  mode = 'page',
  onAskAiAboutImage,
  onClose,
}) => {
  const [query, setQuery] = useState<string>('');
  const [activeQuery, setActiveQuery] = useState<string>('');
  const [results, setResults] = useState<ImageSearchResult[]>([]);
  const [provider, setProvider] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [failedKeys, setFailedKeys] = useState<Set<string>>(() => new Set());
  const [lightboxImage, setLightboxImage] = useState<ImageSearchResult | null>(null);

  const runSearch = async (term: string) => {
    const clean = term.trim();
    if (!clean) return;
    setQuery(clean);
    setActiveQuery(clean);
    setIsLoading(true);
    setErrorMessage('');
    setFailedKeys(new Set());

    try {
      const resp = await api.searchImages(clean, 8);
      setResults(resp.images || []);
      setProvider(resp.provider || 'none');
      if (!resp.images || resp.images.length === 0) {
        setErrorMessage(`No images found for "${clean}". Try simpler keywords like "human heart diagram" or "Taj Mahal".`);
      }
    } catch (err: any) {
      setResults([]);
      setErrorMessage(err?.message || 'Image search failed. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    runSearch(query);
  };

  const visibleResults = results.filter(
    (img, idx) => !failedKeys.has(`${img.image_url}_${idx}`)
  );

  return (
    <div
      className={`flex-1 min-h-0 flex flex-col bg-[#FAF9F5] text-[#1F1E1D] ${
        mode === 'modal' ? 'rounded-3xl overflow-hidden' : 'overflow-hidden'
      }`}
    >
      {/* Header */}
      <div className="flex-shrink-0 px-4 sm:px-6 py-3 border-b border-[#E5E3DC] bg-white/95 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[#FBF0EB] border border-[#C96442]/20 flex items-center justify-center shrink-0">
            <Images className="w-4 h-4 text-[#C96442]" />
          </div>
          <div className="min-w-0">
            <h1 className="text-sm sm:text-base font-bold text-[#1F1E1D] truncate">
              Image Search
            </h1>
            <p className="text-[11px] text-[#6B6862] truncate">
              Find real diagrams, photos &amp; historical visuals for Std {grade} {subject}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-bold">
            <ShieldCheck className="w-3 h-3 text-emerald-600" />
            <span>SafeSearch ON</span>
          </span>
          {mode === 'modal' && onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl text-[#6B6862] hover:text-[#1F1E1D] hover:bg-[#F3F1EC] transition-colors"
              aria-label="Close Image Search"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6">
        <div className="max-w-5xl mx-auto space-y-5">
          {/* Search Form */}
          <div className="bg-white border border-[#E5E3DC] rounded-2xl p-4 shadow-xs space-y-3">
            <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#949088] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search images & labeled diagrams (e.g., Human heart labeled diagram, Taj Mahal)"
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[#E5E3DC] bg-[#FAF9F5] focus:bg-white focus:border-[#C96442] focus:ring-2 focus:ring-[#C96442]/10 text-xs sm:text-sm text-[#1F1E1D] placeholder-[#949088] focus:outline-none transition-all"
                />
              </div>
              <button
                type="submit"
                disabled={isLoading || !query.trim()}
                className="px-5 py-2.5 rounded-xl bg-[#C96442] hover:bg-[#B55535] disabled:opacity-60 text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 shadow-xs transition-colors shrink-0"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Searching...</span>
                  </>
                ) : (
                  <>
                    <Search className="w-4 h-4" />
                    <span>Search Images</span>
                  </>
                )}
              </button>
            </form>

            {/* Quick topic chips */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#949088] mr-1">
                Try:
              </span>
              {QUICK_SEARCHES.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => runSearch(chip)}
                  className="px-2.5 py-1 rounded-full bg-[#F3F1EC] hover:bg-[#EAE7DF] border border-[#E5E3DC] text-[11px] font-medium text-[#1F1E1D] transition-colors"
                >
                  {chip}
                </button>
              ))}
            </div>
          </div>

          {/* Error Banner */}
          {errorMessage && !isLoading && (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Results Area */}
          {isLoading ? (
            <div className="py-16 flex flex-col items-center justify-center gap-3 text-center">
              <Loader2 className="w-8 h-8 text-[#C96442] animate-spin" />
              <p className="text-sm font-bold text-[#1F1E1D]">Searching safe educational images...</p>
              <p className="text-xs text-[#6B6862]">Looking up &ldquo;{activeQuery}&rdquo;</p>
            </div>
          ) : visibleResults.length > 0 ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between px-0.5">
                <p className="text-xs font-bold text-[#6B6862]">
                  Showing {visibleResults.length} images for &ldquo;{activeQuery}&rdquo;
                </p>
                {provider && provider !== 'none' && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white border border-[#E5E3DC] text-[#6B6862]">
                    {getProviderBadge(provider)}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {results.map((img, idx) => {
                  const key = `${img.image_url}_${idx}`;
                  if (failedKeys.has(key)) return null;
                  return (
                    <SearchResultCard
                      key={key}
                      image={img}
                      onZoom={setLightboxImage}
                      onAskAi={
                        onAskAiAboutImage
                          ? (picked) => onAskAiAboutImage(picked, mode === 'modal')
                          : undefined
                      }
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
            </div>
          ) : !activeQuery ? (
            <div className="bg-white border border-dashed border-[#D7D3C9] rounded-2xl py-14 px-6 text-center space-y-2">
              <div className="w-12 h-12 rounded-2xl bg-[#FBF0EB] border border-[#C96442]/20 flex items-center justify-center mx-auto">
                <Images className="w-6 h-6 text-[#C96442]" />
              </div>
              <p className="text-sm font-bold text-[#1F1E1D]">
                Search real photos &amp; labeled diagrams
              </p>
              <p className="text-xs text-[#6B6862] max-w-md mx-auto">
                Click any image to preview full size, download it, or click &ldquo;Ask AI about this image&rdquo; to discuss it in VidyAI Chat. Available free for all students.
              </p>
            </div>
          ) : null}
        </div>
      </div>

      {/* Full-size Lightbox */}
      <ImageLightbox
        image={lightboxImage}
        onClose={() => setLightboxImage(null)}
        onAskAi={
          onAskAiAboutImage
            ? (picked) => onAskAiAboutImage(picked, mode === 'modal')
            : undefined
        }
      />
    </div>
  );
};

interface ImageSearchModalProps extends Omit<ImageSearchProps, 'mode'> {
  isOpen: boolean;
}

export const ImageSearchModal: React.FC<ImageSearchModalProps> = ({
  isOpen,
  onClose,
  ...props
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose?.();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[105] bg-[#1F1E1D]/55 backdrop-blur-xs flex items-center justify-center p-2 sm:p-5 animate-fadeIn"
      role="dialog"
      aria-modal="true"
      aria-label="Image Search"
      onClick={() => onClose?.()}
    >
      <div
        className="w-full max-w-5xl h-[90vh] max-h-[820px] rounded-3xl overflow-hidden shadow-2xl border border-[#E5E3DC] flex flex-col bg-[#FAF9F5]"
        onClick={(e) => e.stopPropagation()}
      >
        <ImageSearch {...props} mode="modal" onClose={onClose} />
      </div>
    </div>
  );
};

export default ImageSearch;
