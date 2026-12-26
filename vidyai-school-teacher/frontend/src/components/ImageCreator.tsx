'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Palette,
  Sparkles,
  Download,
  Bookmark,
  MessageSquare,
  ZoomIn,
  X,
  Loader2,
  AlertCircle,
  Crown,
  Trash2,
  Check,
  LogIn,
  Image as ImageIcon,
  History,
} from 'lucide-react';
import {
  api,
  ImageCreatorStyle,
  ImageCreatorAspectRatio,
  ImageCreatorResolution,
  ImageCreatorQuota,
  GeneratedImageRecord,
} from '@/lib/api';
import { VidyaUserProfile, getFirebaseIdToken } from '@/lib/firebase';

const STYLE_OPTIONS: {
  id: ImageCreatorStyle;
  emoji: string;
  label: string;
  desc: string;
}[] = [
  {
    id: 'photo',
    emoji: '📷',
    label: 'Real Photo',
    desc: 'Crisp photorealistic 4K output',
  },
  {
    id: 'scientific-diagram',
    emoji: '🧬',
    label: 'Scientific Diagram',
    desc: 'Labeled parts & infographic detail',
  },
  {
    id: 'textbook-illustration',
    emoji: '📚',
    label: 'Textbook Illustration',
    desc: 'Clean academic student visual',
  },
  {
    id: 'historical',
    emoji: '📜',
    label: 'Historical Scene',
    desc: 'Vivid historically accurate art',
  },
  {
    id: 'sketch',
    emoji: '✏️',
    label: 'Concept Sketch',
    desc: 'Pencil & ink technical drawing',
  },
];

const RESOLUTION_OPTIONS: {
  id: ImageCreatorResolution;
  label: string;
  subtitle: string;
}[] = [
  { id: '1K', label: '1K', subtitle: 'Fast' },
  { id: '2K', label: '2K', subtitle: 'HD' },
  { id: '4K', label: '4K', subtitle: 'Ultra HD' },
];

const ASPECT_RATIO_OPTIONS: {
  id: ImageCreatorAspectRatio;
  label: string;
  subtitle: string;
}[] = [
  { id: '1:1', label: '1:1', subtitle: 'Square' },
  { id: '16:9', label: '16:9', subtitle: 'Widescreen' },
  { id: '4:3', label: '4:3', subtitle: 'Textbook' },
];

const EDUCATIONAL_TIPS = [
  'Tip: Visual diagrams boost recall by up to 65% compared to reading plain text alone.',
  'Tip: Try specifying labels like "with xylem, phloem, and stomata labeled" for biology charts.',
  'Tip: For History topics, mention era details such as "Indus Valley brick drainage streets, daylight."',
  'Tip: Use 4:3 Textbook ratio for notebook printouts and 16:9 for classroom presentations.',
  'Tip: After generating, click "Send to AI Chat" to ask VidyAI questions about your visual!',
];

const QUICK_PROMPTS = [
  'Cross-section of human heart with valves and chambers labeled',
  'Harappan civilization town planning and Great Bath',
  'Photosynthesis process inside a green leaf',
  'Solar system planets in orbital order',
];

function getStyleLabel(styleId: string): string {
  const found = STYLE_OPTIONS.find((s) => s.id === styleId);
  return found ? `${found.emoji} ${found.label}` : styleId;
}

export interface ImageCreatorProps {
  grade: number;
  subject: string;
  user: VidyaUserProfile | null;
  isPro: boolean;
  mode?: 'page' | 'modal';
  onSaveToNotebook?: (title: string, content: string, subject: string) => Promise<void> | void;
  onSendToChat?: (image: GeneratedImageRecord, insertIntoActiveChat: boolean) => void;
  onOpenUpgrade?: (reason?: string) => void;
  onRequireSignIn?: () => void;
  onClose?: () => void;
}

export const ImageCreator: React.FC<ImageCreatorProps> = ({
  grade,
  subject,
  user,
  isPro,
  mode = 'page',
  onSaveToNotebook,
  onSendToChat,
  onOpenUpgrade,
  onRequireSignIn,
  onClose,
}) => {
  const [prompt, setPrompt] = useState<string>('');
  const [style, setStyle] = useState<ImageCreatorStyle>('photo');
  const [aspectRatio, setAspectRatio] = useState<ImageCreatorAspectRatio>('4:3');
  const [resolution, setResolution] = useState<ImageCreatorResolution>(isPro ? '4K' : '1K');
  const [resolutionTouched, setResolutionTouched] = useState<boolean>(false);

  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [progress, setProgress] = useState<number>(0);
  const [tipIndex, setTipIndex] = useState<number>(0);
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [errorIsQuota, setErrorIsQuota] = useState<boolean>(false);
  const [toastError, setToastError] = useState<string>('');

  const [activeImage, setActiveImage] = useState<GeneratedImageRecord | null>(null);
  const [history, setHistory] = useState<GeneratedImageRecord[]>([]);
  const [historyLoading, setHistoryLoading] = useState<boolean>(false);
  const [quota, setQuota] = useState<ImageCreatorQuota | null>(null);

  const [lightboxOpen, setLightboxOpen] = useState<boolean>(false);
  const [savedFeedback, setSavedFeedback] = useState<boolean>(false);
  const [downloading, setDownloading] = useState<boolean>(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const isAuthenticated = Boolean(user && !user.isGuest);

  const loadHistory = useCallback(async () => {
    if (!isAuthenticated) {
      setHistory([]);
      setQuota(null);
      return;
    }
    setHistoryLoading(true);
    try {
      const token = await getFirebaseIdToken();
      if (!token) return;
      const res = await api.getAiImageHistory(token, 24);
      setHistory(res.images || []);
      setQuota(res.quota || null);
      setActiveImage((prev) => prev || (res.images && res.images.length > 0 ? res.images[0] : null));
    } catch (err) {
      console.warn('Could not load image creator history:', err);
    } finally {
      setHistoryLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory, isPro]);

  // Default Pro users to 4K Ultra HD and Free users to 1K Fast unless manually changed
  useEffect(() => {
    if (!resolutionTouched) {
      setResolution(isPro ? '4K' : '1K');
    }
  }, [isPro, resolutionTouched]);

  // Auto-dismiss floating error toast after 10 seconds
  useEffect(() => {
    if (!toastError) return;
    const t = setTimeout(() => setToastError(''), 10000);
    return () => clearTimeout(t);
  }, [toastError]);

  // Animated progress bar & rotating educational tips while generating
  useEffect(() => {
    if (!isGenerating) return;
    setProgress(8);
    setTipIndex(Math.floor(Math.random() * EDUCATIONAL_TIPS.length));

    const progressTimer = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 92) return prev;
        const step = prev < 45 ? 7 : prev < 75 ? 4 : 2;
        return Math.min(92, prev + step);
      });
    }, 550);

    const tipTimer = setInterval(() => {
      setTipIndex((prev) => (prev + 1) % EDUCATIONAL_TIPS.length);
    }, 3600);

    return () => {
      clearInterval(progressTimer);
      clearInterval(tipTimer);
    };
  }, [isGenerating]);

  // Close lightbox on Escape
  useEffect(() => {
    if (!lightboxOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [lightboxOpen]);

  const handleGenerate = async () => {
    const clean = prompt.trim();
    if (clean.length < 3) {
      setErrorMessage('Please describe the image you want to create (at least 3 characters).');
      setErrorIsQuota(false);
      return;
    }
    if (!isAuthenticated) {
      setErrorMessage('Please sign in with Google or Email to generate and save educational images.');
      setErrorIsQuota(false);
      return;
    }

    setErrorMessage('');
    setToastError('');
    setErrorIsQuota(false);
    setSavedFeedback(false);
    setIsGenerating(true);

    try {
      const token = await getFirebaseIdToken(true);
      if (!token) {
        throw new Error('Your sign-in session expired. Please sign in again.');
      }

      const result = await api.generateAiImage(token, {
        prompt: clean,
        style,
        aspect_ratio: aspectRatio,
        resolution,
      });

      const created: GeneratedImageRecord = {
        id: result.id,
        prompt: result.prompt,
        style: result.style,
        aspect_ratio: result.aspect_ratio,
        resolution: result.resolution || resolution,
        image_url: result.image_url,
        model_used: result.model_used,
        created_at: result.created_at,
      };

      setProgress(100);
      setActiveImage(created);
      setQuota(result.quota || null);
      setHistory((prev) => [created, ...prev.filter((item) => item.id !== created.id)]);
    } catch (err: any) {
      const msg = err?.message || 'Failed to generate image. Please try again.';
      const status = err?.status;
      setErrorMessage(msg);
      setToastError(msg);
      setErrorIsQuota(status === 429 && /daily free limit/i.test(msg));
    } finally {
      setTimeout(() => {
        setIsGenerating(false);
        setProgress(0);
      }, 250);
    }
  };

  const handleDownload = async (img: GeneratedImageRecord) => {
    setDownloading(true);
    try {
      const resp = await fetch(img.image_url);
      if (!resp.ok) throw new Error('Download failed');
      const blob = await resp.blob();
      const objUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const safeName = img.prompt.toLowerCase().replace(/[^a-z0-9]+/g, '_').slice(0, 40) || 'vidyai_visual';
      a.href = objUrl;
      a.download = `${safeName}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(objUrl);
    } catch {
      window.open(img.image_url, '_blank', 'noopener,noreferrer');
    } finally {
      setDownloading(false);
    }
  };

  const handleSaveNote = async (img: GeneratedImageRecord) => {
    if (!onSaveToNotebook) return;
    const title = img.prompt.length > 52 ? `${img.prompt.slice(0, 52)}...` : img.prompt;
    const content = `### AI Educational Visual (Std ${grade} ${subject})\n\n![${img.prompt}](${img.image_url})\n\n- **Prompt:** ${img.prompt}\n- **Style:** ${getStyleLabel(img.style)}\n- **Aspect Ratio:** ${img.aspect_ratio}`;
    await onSaveToNotebook(`Visual: ${title}`, content, subject);
    setSavedFeedback(true);
    setTimeout(() => setSavedFeedback(false), 2600);
  };

  const handleDeleteHistoryItem = async (imgId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!isAuthenticated || deletingId) return;
    setDeletingId(imgId);
    try {
      const token = await getFirebaseIdToken();
      if (!token) return;
      const ok = await api.deleteAiImage(token, imgId);
      if (ok) {
        setHistory((prev) => {
          const next = prev.filter((item) => item.id !== imgId);
          if (activeImage?.id === imgId) {
            setActiveImage(next[0] || null);
          }
          return next;
        });
      }
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className={`flex-1 min-h-0 flex flex-col bg-[#FAF9F5] text-[#1F1E1D] ${mode === 'modal' ? 'rounded-3xl overflow-hidden' : 'overflow-hidden'}`}>
      {/* Top Bar */}
      <div className="flex-shrink-0 px-4 sm:px-6 py-3 border-b border-[#E5E3DC] bg-white/90 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[#FBF0EB] border border-[#C96442]/20 flex items-center justify-center shrink-0">
            <Palette className="w-4.5 h-4.5 text-[#C96442]" />
          </div>
          <div className="min-w-0">
            <h1 className="text-sm sm:text-base font-bold text-[#1F1E1D] truncate">
              🎨 AI Image Creator
            </h1>
            <p className="text-[11px] text-[#6B6862] truncate">
              Generate GSEB diagrams, textbook illustrations &amp; historical scenes
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isAuthenticated && (
            isPro || quota?.unlimited ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 border border-amber-300/70 text-[11px] font-bold">
                <Crown className="w-3 h-3 text-amber-600" />
                <span>Unlimited</span>
              </span>
            ) : (
              <button
                type="button"
                onClick={() => onOpenUpgrade?.('Unlimited AI Image Creator')}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F3F1EC] hover:bg-amber-100 text-[#1F1E1D] border border-[#E5E3DC] text-[11px] font-bold transition-colors"
                title="Upgrade to VidyAI Pro for unlimited image generations"
              >
                <span>
                  {quota ? `${quota.remaining_today ?? 0}/${quota.daily_limit ?? 3} free today` : '3 free/day'}
                </span>
                <Crown className="w-3 h-3 text-amber-600" />
              </button>
            )
          )}

          {mode === 'modal' && onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl text-[#6B6862] hover:text-[#1F1E1D] hover:bg-[#F3F1EC] transition-colors"
              aria-label="Close Image Creator"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Dual-Pane Body */}
      <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6">
        <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* LEFT PANE: Controls */}
          <div className="lg:col-span-5 bg-white border border-[#E5E3DC] rounded-2xl p-4 sm:p-5 shadow-xs space-y-4">
            {!isAuthenticated && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 flex items-start justify-between gap-2.5">
                <div className="text-xs text-amber-900">
                  <p className="font-bold">Sign in to generate images</p>
                  <p className="text-[11px] text-amber-800 mt-0.5">
                    Free accounts get 3 AI visuals/day. VidyAI Pro gets unlimited generations.
                  </p>
                </div>
                {onRequireSignIn && (
                  <button
                    type="button"
                    onClick={onRequireSignIn}
                    className="px-2.5 py-1.5 rounded-lg bg-[#C96442] text-white text-[11px] font-bold flex items-center gap-1 shrink-0 hover:bg-[#B55535]"
                  >
                    <LogIn className="w-3 h-3" />
                    <span>Sign In</span>
                  </button>
                )}
              </div>
            )}

            {/* Prompt Text Area */}
            <div className="space-y-1.5">
              <label htmlFor="image-creator-prompt" className="text-xs font-bold text-[#1F1E1D] flex items-center justify-between">
                <span>Describe Your Visual</span>
                <span className="text-[10px] font-medium text-[#949088]">Std {grade} • {subject}</span>
              </label>
              <textarea
                id="image-creator-prompt"
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                rows={4}
                maxLength={1000}
                placeholder="What image do you want to create? (e.g., Cross-section of human heart, Harappan civilization town planning)"
                className="w-full rounded-xl border border-[#E5E3DC] bg-[#FAF9F5] focus:bg-white focus:border-[#C96442] focus:ring-2 focus:ring-[#C96442]/10 p-3 text-xs sm:text-sm text-[#1F1E1D] placeholder-[#949088] resize-none focus:outline-none transition-all"
              />
              {/* Quick Example Chips */}
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {QUICK_PROMPTS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => setPrompt(q)}
                    className="text-[10px] px-2 py-1 rounded-lg bg-[#F3F1EC] hover:bg-[#EAE7DF] text-[#6B6862] hover:text-[#1F1E1D] border border-[#E5E3DC] transition-colors truncate max-w-full"
                    title={q}
                  >
                    {q.length > 38 ? `${q.slice(0, 38)}…` : q}
                  </button>
                ))}
              </div>
            </div>

            {/* Style Selector Cards */}
            <div className="space-y-2">
              <span className="text-xs font-bold text-[#1F1E1D] block">Visual Style</span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {STYLE_OPTIONS.map((opt) => {
                  const active = style === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setStyle(opt.id)}
                      className={`p-2.5 rounded-xl border text-left transition-all flex items-start gap-2.5 ${
                        active
                          ? 'bg-[#FBF0EB] border-[#C96442] ring-1 ring-[#C96442]/30 shadow-2xs'
                          : 'bg-[#FAF9F5] hover:bg-[#F3F1EC] border-[#E5E3DC]'
                      }`}
                    >
                      <span className="text-base leading-none mt-0.5">{opt.emoji}</span>
                      <div className="min-w-0">
                        <p className={`text-[11px] font-bold leading-tight ${active ? 'text-[#C96442]' : 'text-[#1F1E1D]'}`}>
                          {opt.label}
                        </p>
                        <p className="text-[10px] text-[#6B6862] leading-tight mt-0.5">
                          {opt.desc}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Aspect Ratio Selector */}
            <div className="space-y-2">
              <span className="text-xs font-bold text-[#1F1E1D] block">Aspect Ratio</span>
              <div className="grid grid-cols-3 gap-2">
                {ASPECT_RATIO_OPTIONS.map((ar) => {
                  const active = aspectRatio === ar.id;
                  return (
                    <button
                      key={ar.id}
                      type="button"
                      onClick={() => setAspectRatio(ar.id)}
                      className={`py-2 px-2 rounded-xl border text-center transition-all ${
                        active
                          ? 'bg-[#C96442] border-[#C96442] text-white shadow-xs'
                          : 'bg-[#FAF9F5] hover:bg-[#F3F1EC] border-[#E5E3DC] text-[#1F1E1D]'
                      }`}
                    >
                      <span className="block text-xs font-bold">{ar.label}</span>
                      <span className={`block text-[10px] ${active ? 'text-white/85' : 'text-[#6B6862]'}`}>
                        {ar.subtitle}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Resolution Selector */}
            <div className="space-y-2">
              <span className="text-xs font-bold text-[#1F1E1D] block">Resolution</span>
              <div className="grid grid-cols-3 gap-2">
                {RESOLUTION_OPTIONS.map((resOpt) => {
                  const active = resolution === resOpt.id;
                  return (
                    <button
                      key={resOpt.id}
                      type="button"
                      onClick={() => {
                        setResolutionTouched(true);
                        setResolution(resOpt.id);
                      }}
                      className={`py-2 px-2 rounded-xl border text-center transition-all ${
                        active
                          ? 'bg-[#1F1E1D] border-[#1F1E1D] text-white shadow-xs'
                          : 'bg-[#FAF9F5] hover:bg-[#F3F1EC] border-[#E5E3DC] text-[#1F1E1D]'
                      }`}
                    >
                      <span className="block text-xs font-bold">{resOpt.label}</span>
                      <span className={`block text-[10px] ${active ? 'text-white/80' : 'text-[#6B6862]'}`}>
                        {resOpt.subtitle}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Error Banner */}
            {errorMessage && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 space-y-2">
                <div className="flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>{errorMessage}</span>
                </div>
                {errorIsQuota && onOpenUpgrade && (
                  <button
                    type="button"
                    onClick={() => onOpenUpgrade('Unlimited AI Image Creator')}
                    className="w-full py-1.5 rounded-lg bg-gradient-to-r from-[#C96442] to-[#D97706] text-white text-[11px] font-bold flex items-center justify-center gap-1.5"
                  >
                    <Crown className="w-3.5 h-3.5" />
                    <span>Upgrade to VidyAI Pro</span>
                  </button>
                )}
              </div>
            )}

            {/* Generate Button + Progress Bar */}
            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={handleGenerate}
                disabled={isGenerating || !prompt.trim()}
                className="w-full py-3 px-4 rounded-xl bg-[#C96442] hover:bg-[#B55535] disabled:opacity-60 disabled:cursor-not-allowed text-white text-sm font-bold flex items-center justify-center gap-2 shadow-sm transition-all"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Generating Visual...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>Generate Image</span>
                  </>
                )}
              </button>

              {isGenerating && (
                <div className="space-y-1.5 pt-1 animate-fadeIn">
                  <div className="w-full h-2 rounded-full bg-[#F3F1EC] overflow-hidden border border-[#E5E3DC]">
                    <div
                      className="h-full bg-gradient-to-r from-[#C96442] to-[#D97706] rounded-full transition-all duration-500"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-[#6B6862] text-center italic">
                    {EDUCATIONAL_TIPS[tipIndex]}
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* RIGHT PANE: Output Preview & History Gallery */}
          <div className="lg:col-span-7 space-y-5">
            {/* Active Preview Card */}
            <div className="bg-white border border-[#E5E3DC] rounded-2xl p-4 sm:p-5 shadow-xs space-y-4">
              {isGenerating && !activeImage ? (
                <div className="min-h-[300px] sm:min-h-[360px] rounded-xl bg-[#FAF9F5] border border-dashed border-[#D7D3C9] flex flex-col items-center justify-center gap-3 p-6 text-center">
                  <Loader2 className="w-8 h-8 text-[#C96442] animate-spin" />
                  <p className="text-sm font-bold text-[#1F1E1D]">Creating your educational visual...</p>
                  <p className="text-xs text-[#6B6862] max-w-sm">{EDUCATIONAL_TIPS[tipIndex]}</p>
                </div>
              ) : activeImage ? (
                <>
                  <div className="relative rounded-xl overflow-hidden border border-[#E5E3DC] bg-[#F3F1EC] group">
                    <img
                      src={activeImage.image_url}
                      alt={activeImage.prompt}
                      onClick={() => setLightboxOpen(true)}
                      className="w-full h-auto max-h-[460px] object-contain mx-auto cursor-zoom-in bg-[#FAF9F5]"
                    />
                    <button
                      type="button"
                      onClick={() => setLightboxOpen(true)}
                      className="absolute top-3 right-3 px-2.5 py-1.5 rounded-lg bg-[#1F1E1D]/70 hover:bg-[#1F1E1D] text-white text-[11px] font-bold flex items-center gap-1 opacity-90 group-hover:opacity-100 transition-opacity"
                    >
                      <ZoomIn className="w-3.5 h-3.5" />
                      <span>Zoom</span>
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-bold text-[#1F1E1D] line-clamp-2">
                        {activeImage.prompt}
                      </p>
                      <p className="text-[11px] text-[#6B6862] mt-0.5">
                        {getStyleLabel(activeImage.style)} • {activeImage.aspect_ratio} • {activeImage.resolution || '1K'}
                      </p>
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-[#F3F1EC]">
                    <button
                      type="button"
                      onClick={() => handleDownload(activeImage)}
                      disabled={downloading}
                      className="px-3 py-2 rounded-xl bg-[#F3F1EC] hover:bg-[#EAE7DF] border border-[#E5E3DC] text-[#1F1E1D] text-xs font-bold flex items-center gap-1.5 transition-colors disabled:opacity-60"
                    >
                      <Download className="w-3.5 h-3.5 text-[#C96442]" />
                      <span>{downloading ? 'Downloading...' : '📥 Download'}</span>
                    </button>

                    {onSaveToNotebook && (
                      <button
                        type="button"
                        onClick={() => handleSaveNote(activeImage)}
                        className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-colors ${
                          savedFeedback
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                            : 'bg-[#F3F1EC] hover:bg-[#EAE7DF] border-[#E5E3DC] text-[#1F1E1D]'
                        }`}
                      >
                        {savedFeedback ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Bookmark className="w-3.5 h-3.5 text-[#C96442]" />
                        )}
                        <span>{savedFeedback ? 'Saved to Notebook!' : '📓 Save to Notebook'}</span>
                      </button>
                    )}

                    {onSendToChat && (
                      <button
                        type="button"
                        onClick={() => onSendToChat(activeImage, mode === 'modal')}
                        className="px-3.5 py-2 rounded-xl bg-[#C96442] hover:bg-[#B55535] text-white text-xs font-bold flex items-center gap-1.5 shadow-xs transition-colors"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>{mode === 'modal' ? '💬 Insert into Chat' : '💬 Send to AI Chat'}</span>
                      </button>
                    )}
                  </div>
                </>
              ) : (
                <div className="min-h-[300px] sm:min-h-[360px] rounded-xl bg-[#FAF9F5] border border-dashed border-[#D7D3C9] flex flex-col items-center justify-center gap-3 p-6 text-center">
                  <div className="w-12 h-12 rounded-2xl bg-[#FBF0EB] border border-[#C96442]/20 flex items-center justify-center">
                    <ImageIcon className="w-6 h-6 text-[#C96442]" />
                  </div>
                  <p className="text-sm font-bold text-[#1F1E1D]">
                    Enter a prompt to visualize any concept.
                  </p>
                  <p className="text-xs text-[#6B6862] max-w-sm">
                    Pick a style like Scientific Diagram or Historical Scene, choose your aspect ratio, and click Generate Image.
                  </p>
                </div>
              )}
            </div>

            {/* History Gallery */}
            <div className="bg-white border border-[#E5E3DC] rounded-2xl p-4 sm:p-5 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-bold uppercase tracking-wider text-[#949088] flex items-center gap-1.5">
                  <History className="w-3.5 h-3.5 text-[#C96442]" />
                  <span>Your Generated Gallery</span>
                </h2>
                {history.length > 0 && (
                  <span className="text-[11px] font-bold text-[#6B6862]">
                    {history.length} saved
                  </span>
                )}
              </div>

              {historyLoading ? (
                <div className="py-6 flex items-center justify-center gap-2 text-xs text-[#6B6862]">
                  <Loader2 className="w-4 h-4 animate-spin text-[#C96442]" />
                  <span>Loading your gallery...</span>
                </div>
              ) : history.length === 0 ? (
                <p className="text-xs text-[#949088] py-4 text-center">
                  {isAuthenticated
                    ? 'Your generated diagrams and illustrations will appear here.'
                    : 'Sign in to keep a gallery of your generated visuals.'}
                </p>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {history.map((item) => {
                    const selected = activeImage?.id === item.id;
                    return (
                      <div
                        key={item.id}
                        onClick={() => setActiveImage(item)}
                        className={`group relative rounded-xl overflow-hidden border cursor-pointer transition-all bg-[#FAF9F5] ${
                          selected
                            ? 'border-[#C96442] ring-2 ring-[#C96442]/20'
                            : 'border-[#E5E3DC] hover:border-[#C96442]/50'
                        }`}
                      >
                        <img
                          src={item.image_url}
                          alt={item.prompt}
                          className="w-full h-28 object-cover"
                          loading="lazy"
                        />
                        <div className="p-2">
                          <p className="text-[11px] font-semibold text-[#1F1E1D] line-clamp-1">
                            {item.prompt}
                          </p>
                          <p className="text-[9px] text-[#6B6862] mt-0.5 truncate">
                            {getStyleLabel(item.style)} • {item.resolution || '1K'}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => handleDeleteHistoryItem(item.id, e)}
                          disabled={deletingId === item.id}
                          className="absolute top-1.5 right-1.5 p-1 rounded-md bg-[#1F1E1D]/65 hover:bg-rose-600 text-white opacity-0 group-hover:opacity-100 transition-opacity"
                          title="Delete image"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Floating Error Toast */}
      {toastError && (
        <div
          role="alert"
          className="fixed top-4 right-4 z-[140] max-w-md w-[calc(100vw-2rem)] bg-rose-600 text-white rounded-2xl shadow-2xl border border-rose-500 p-3.5 flex items-start gap-2.5 animate-fadeIn"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold">Image Generation Failed</p>
            <p className="text-[11px] text-rose-100 mt-0.5 break-words leading-relaxed">
              {toastError}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setToastError('')}
            className="p-1 rounded-lg hover:bg-white/15 transition-colors shrink-0"
            aria-label="Dismiss error"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* High-Res Lightbox Modal */}
      {lightboxOpen && activeImage && (
        <div
          className="fixed inset-0 z-[130] bg-[#1F1E1D]/85 backdrop-blur-xs flex items-center justify-center p-4 animate-fadeIn"
          onClick={() => setLightboxOpen(false)}
        >
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            className="absolute top-4 right-4 p-2 rounded-full bg-white/15 hover:bg-white/25 text-white transition-colors"
            aria-label="Close zoom preview"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="max-w-5xl max-h-[90vh] flex flex-col items-center gap-3" onClick={(e) => e.stopPropagation()}>
            <img
              src={activeImage.image_url}
              alt={activeImage.prompt}
              className="max-w-full max-h-[80vh] rounded-2xl shadow-2xl bg-white object-contain"
            />
            <p className="text-xs sm:text-sm text-white/90 text-center max-w-2xl">
              {activeImage.prompt}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

interface ImageCreatorModalProps extends Omit<ImageCreatorProps, 'mode'> {
  isOpen: boolean;
}

export const ImageCreatorModal: React.FC<ImageCreatorModalProps> = ({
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
      aria-label="AI Image Creator"
      onClick={() => onClose?.()}
    >
      <div
        className="w-full max-w-6xl h-[92vh] max-h-[880px] rounded-3xl overflow-hidden shadow-2xl border border-[#E5E3DC] flex flex-col bg-[#FAF9F5]"
        onClick={(e) => e.stopPropagation()}
      >
        <ImageCreator {...props} mode="modal" onClose={onClose} />
      </div>
    </div>
  );
};

export default ImageCreator;
