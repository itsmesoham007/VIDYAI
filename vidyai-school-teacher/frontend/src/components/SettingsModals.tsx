'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Clock,
  BadgeCheck,
  Crown,
  Sparkles,
  Smile,
  Globe,
  Lock,
  Keyboard,
  Upload,
  Link2,
  Copy,
  Check,
  Trash2,
  ExternalLink,
  MessageSquare,
  Star,
  HelpCircle,
  Loader2,
  AlertCircle,
  ChevronDown,
  Share2,
} from 'lucide-react';
import {
  api,
  UserSubscription,
  UsageStatsResponse,
  SharedChatLink,
} from '@/lib/api';
import { ChatSession } from '@/lib/chatHistory';
import { VidyaUserProfile, getFirebaseIdToken } from '@/lib/firebase';
import { getCanonicalSubjectsForGrade } from '@/lib/subjects';
import {
  VidyAISettings,
  ExplanationStyle,
  PRESET_AVATAR_EMOJIS,
} from '@/lib/settings';

export type ActiveSettingsModal =
  | null
  | 'usage'
  | 'subscription'
  | 'personal_intelligence'
  | 'avatar'
  | 'task_settings'
  | 'browser'
  | 'shortcuts'
  | 'import_memory'
  | 'public_links'
  | 'feedback'
  | 'help_centre';

interface ModalShellProps {
  title: string;
  subtitle?: string;
  icon: React.ReactNode;
  onClose: () => void;
  children: React.ReactNode;
  maxWidth?: string;
}

const ModalShell: React.FC<ModalShellProps> = ({
  title,
  subtitle,
  icon,
  onClose,
  children,
  maxWidth = 'max-w-lg',
}) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[120] bg-[#1F1E1D]/55 backdrop-blur-xs flex items-center justify-center p-4 animate-fadeIn"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        className={`w-full ${maxWidth} bg-white border border-[#E5E3DC] rounded-2xl shadow-2xl overflow-hidden max-h-[88vh] flex flex-col`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex-shrink-0 px-5 py-4 border-b border-[#E5E3DC] bg-[#FAF9F5] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-[#FBF0EB] border border-[#C96442]/20 text-[#C96442] flex items-center justify-center shrink-0">
              {icon}
            </span>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-[#1F1E1D] truncate">{title}</h2>
              {subtitle && (
                <p className="text-[11px] text-[#6B6862] truncate">{subtitle}</p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-[#6B6862] hover:text-[#1F1E1D] hover:bg-[#EAE7DF] transition-colors"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-5">{children}</div>
      </div>
    </div>
  );
};

interface SettingsModalsProps {
  activeModal: ActiveSettingsModal;
  onClose: () => void;
  settings: VidyAISettings;
  onUpdateSettings: (patch: Partial<VidyAISettings>) => void;
  user: VidyaUserProfile;
  grade: number;
  subject: string;
  subscription: UserSubscription | null;
  isPro: boolean;
  activeSession: ChatSession | null;
  onGradeChange: (newGrade: number) => void;
  onSocraticDefaultChange: (val: boolean) => void;
  onOpenUpgrade: () => void;
  onSubscriptionUpdated: (sub: UserSubscription) => void;
}

export const SettingsModals: React.FC<SettingsModalsProps> = ({
  activeModal,
  onClose,
  settings,
  onUpdateSettings,
  user,
  grade,
  subject,
  subscription,
  isPro,
  activeSession,
  onGradeChange,
  onSocraticDefaultChange,
  onOpenUpgrade,
  onSubscriptionUpdated,
}) => {
  if (!activeModal) return null;

  switch (activeModal) {
    case 'usage':
      return <UsageLimitsModal isPro={isPro} onClose={onClose} onOpenUpgrade={onOpenUpgrade} />;
    case 'subscription':
      return (
        <ManageSubscriptionModal
          isPro={isPro}
          subscription={subscription}
          user={user}
          onClose={onClose}
          onOpenUpgrade={onOpenUpgrade}
          onSubscriptionUpdated={onSubscriptionUpdated}
        />
      );
    case 'personal_intelligence':
      return (
        <PersonalIntelligenceModal
          settings={settings}
          grade={grade}
          onGradeChange={onGradeChange}
          onUpdateSettings={onUpdateSettings}
          onClose={onClose}
        />
      );
    case 'avatar':
      return (
        <AvatarModal
          settings={settings}
          user={user}
          onUpdateSettings={onUpdateSettings}
          onClose={onClose}
        />
      );
    case 'task_settings':
      return (
        <TaskSettingsModal
          settings={settings}
          onUpdateSettings={onUpdateSettings}
          onSocraticDefaultChange={onSocraticDefaultChange}
          onClose={onClose}
        />
      );
    case 'browser':
      return (
        <BrowserSettingsModal
          settings={settings}
          onUpdateSettings={onUpdateSettings}
          onClose={onClose}
        />
      );
    case 'shortcuts':
      return <KeyboardShortcutsModal onClose={onClose} />;
    case 'import_memory':
      return (
        <ImportMemoryModal
          settings={settings}
          onUpdateSettings={onUpdateSettings}
          onClose={onClose}
        />
      );
    case 'public_links':
      return (
        <PublicLinksModal
          user={user}
          grade={grade}
          subject={subject}
          activeSession={activeSession}
          onClose={onClose}
        />
      );
    case 'feedback':
      return <SendFeedbackModal user={user} onClose={onClose} />;
    case 'help_centre':
      return <HelpCentreModal onClose={onClose} />;
    default:
      return null;
  }
};

/* ---------------- 1. Usage Limits Modal ---------------- */
const UsageLimitsModal: React.FC<{
  isPro: boolean;
  onClose: () => void;
  onOpenUpgrade: () => void;
}> = ({ isPro, onClose, onOpenUpgrade }) => {
  const [stats, setStats] = useState<UsageStatsResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const token = await getFirebaseIdToken();
        const res = await api.getUsageStats(token);
        if (!cancelled) setStats(res);
      } catch {
        // leave default fallback
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const chatsUsed = stats?.chat_count ?? 0;
  const chatLimit = stats?.chat_limit ?? (isPro ? null : 50);
  const imgUsed = stats?.image_search_count ?? 0;
  const imgLimit = stats?.image_search_limit ?? (isPro ? null : 20);

  const chatPct = chatLimit ? Math.min(100, Math.round((chatsUsed / chatLimit) * 100)) : 0;
  const imgPct = imgLimit ? Math.min(100, Math.round((imgUsed / imgLimit) * 100)) : 0;

  return (
    <ModalShell
      title="Usage limits"
      subtitle="Today's activity & plan allowances (resets daily at 00:00 UTC)"
      icon={<Clock className="w-4 h-4" />}
      onClose={onClose}
    >
      <div className="space-y-4">
        <div className="flex items-center justify-between p-3 rounded-xl bg-[#FAF9F5] border border-[#E5E3DC]">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#949088]">Current Plan</p>
            <p className="text-sm font-bold text-[#1F1E1D] flex items-center gap-1.5 mt-0.5">
              {isPro ? (
                <>
                  <Crown className="w-4 h-4 text-amber-600" />
                  <span>VidyAI Pro</span>
                </>
              ) : (
                <span>VidyAI Free</span>
              )}
            </p>
          </div>
          {!isPro && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenUpgrade();
              }}
              className="px-3 py-1.5 rounded-xl bg-[#C96442] hover:bg-[#B55535] text-white text-xs font-bold flex items-center gap-1"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Upgrade</span>
            </button>
          )}
        </div>

        {loading ? (
          <div className="py-8 flex items-center justify-center gap-2 text-xs text-[#6B6862]">
            <Loader2 className="w-4 h-4 animate-spin text-[#C96442]" />
            <span>Loading usage...</span>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="p-3.5 rounded-xl bg-[#FAF9F5] border border-[#E5E3DC] space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-[#1F1E1D]">Daily AI Chats</span>
                <span className="font-semibold text-[#6B6862]">
                  {chatsUsed} / {chatLimit ?? 'Unlimited'}
                </span>
              </div>
              <div className="h-2 rounded-full bg-[#E5E3DC] overflow-hidden">
                <div
                  className="h-full bg-[#C96442] rounded-full transition-all"
                  style={{ width: `${chatLimit ? chatPct : 12}%` }}
                />
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-[#FAF9F5] border border-[#E5E3DC] space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-[#1F1E1D]">Image Searches Used</span>
                <span className="font-semibold text-[#6B6862]">
                  {imgUsed} / {imgLimit ?? 'Unlimited'}
                </span>
              </div>
              <div className="h-2 rounded-full bg-[#E5E3DC] overflow-hidden">
                <div
                  className="h-full bg-emerald-600 rounded-full transition-all"
                  style={{ width: `${imgLimit ? imgPct : 12}%` }}
                />
              </div>
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2.5 pt-1 text-[11px]">
          <div className="p-3 rounded-xl border border-[#E5E3DC] bg-white space-y-1">
            <p className="font-bold text-[#1F1E1D]">Free Plan</p>
            <p className="text-[#6B6862]">• VidyAI Spark model</p>
            <p className="text-[#6B6862]">• 50 chats / day</p>
            <p className="text-[#6B6862]">• 20 image searches / day</p>
          </div>
          <div className="p-3 rounded-xl border border-[#C96442]/40 bg-[#FBF0EB] space-y-1">
            <p className="font-bold text-[#C96442]">Pro Plan (₹149/mo)</p>
            <p className="text-[#1F1E1D]">• Nova, Pulse &amp; Apex</p>
            <p className="text-[#1F1E1D]">• Unlimited daily chats</p>
            <p className="text-[#1F1E1D]">• Unlimited image search</p>
          </div>
        </div>
      </div>
    </ModalShell>
  );
};

/* ---------------- 2. Manage Subscription Modal ---------------- */
const ManageSubscriptionModal: React.FC<{
  isPro: boolean;
  subscription: UserSubscription | null;
  user: VidyaUserProfile;
  onClose: () => void;
  onOpenUpgrade: () => void;
  onSubscriptionUpdated: (sub: UserSubscription) => void;
}> = ({ isPro, subscription, user, onClose, onOpenUpgrade, onSubscriptionUpdated }) => {
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const renewalDate = subscription?.pro_expires_at
    ? new Date(subscription.pro_expires_at).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : 'Not scheduled';

  const handleCancel = async () => {
    setCancelling(true);
    setErr('');
    setMsg('');
    try {
      const token = await getFirebaseIdToken(true);
      if (!token) throw new Error('Please sign in again to manage your subscription.');
      const res = await api.cancelProSubscription(token);
      onSubscriptionUpdated(res.subscription);
      setMsg('Your VidyAI Pro subscription has been cancelled.');
      setConfirmCancel(false);
    } catch (e: any) {
      setErr(e?.message || 'Could not cancel subscription right now.');
    } finally {
      setCancelling(false);
    }
  };

  return (
    <ModalShell
      title="Manage subscription"
      subtitle="Billing status & Razorpay plan controls"
      icon={<BadgeCheck className="w-4 h-4" />}
      onClose={onClose}
    >
      <div className="space-y-4">
        <div className="p-4 rounded-2xl bg-[#FAF9F5] border border-[#E5E3DC] space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#6B6862]">Active Plan</span>
            <span
              className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                isPro
                  ? 'bg-amber-100 text-amber-900 border border-amber-300'
                  : 'bg-[#E5E3DC] text-[#6B6862]'
              }`}
            >
              {isPro ? 'VidyAI Pro' : 'VidyAI Free'}
            </span>
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className="text-[#6B6862]">Account</span>
            <span className="font-semibold text-[#1F1E1D] truncate max-w-[220px]">
              {user.email || (user.isGuest ? 'Guest Session' : user.name)}
            </span>
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className="text-[#6B6862]">Renewal Date</span>
            <span className="font-semibold text-[#1F1E1D]">
              {isPro ? renewalDate : '—'}
            </span>
          </div>
          {subscription?.razorpay_subscription_id && (
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#6B6862]">Subscription ID</span>
              <span className="font-mono text-[10px] text-[#6B6862]">
                {subscription.razorpay_subscription_id}
              </span>
            </div>
          )}
        </div>

        {msg && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
            <Check className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{msg}</span>
          </div>
        )}
        {err && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{err}</span>
          </div>
        )}

        {isPro ? (
          confirmCancel ? (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 space-y-2.5">
              <p className="text-xs font-semibold text-rose-900">
                Are you sure you want to cancel your VidyAI Pro subscription? You will return to the Free plan (VidyAI Spark).
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCancel}
                  disabled={cancelling}
                  className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-60"
                >
                  {cancelling && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Confirm Cancel</span>
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmCancel(false)}
                  className="px-3.5 py-2 rounded-xl bg-white border border-[#E5E3DC] text-[#1F1E1D] text-xs font-bold"
                >
                  Keep Pro
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmCancel(true)}
              className="w-full py-2.5 rounded-xl bg-white hover:bg-rose-50 border border-[#E5E3DC] hover:border-rose-300 text-rose-700 text-xs font-bold transition-colors"
            >
              Manage / Cancel Razorpay Subscription
            </button>
          )
        ) : (
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenUpgrade();
            }}
            className="w-full py-2.5 rounded-xl bg-[#C96442] hover:bg-[#B55535] text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
          >
            <Crown className="w-3.5 h-3.5" />
            <span>Upgrade to VidyAI Pro — ₹149/month</span>
          </button>
        )}
      </div>
    </ModalShell>
  );
};

/* ---------------- 3. Personal Intelligence Modal ---------------- */
const PersonalIntelligenceModal: React.FC<{
  settings: VidyAISettings;
  grade: number;
  onGradeChange: (g: number) => void;
  onUpdateSettings: (patch: Partial<VidyAISettings>) => void;
  onClose: () => void;
}> = ({ settings, grade, onGradeChange, onUpdateSettings, onClose }) => {
  const pi = settings.personalIntelligence;
  const [selectedGrade, setSelectedGrade] = useState(grade);
  const [weakSubjects, setWeakSubjects] = useState<string[]>(pi.weakSubjects);
  const [explanationStyle, setExplanationStyle] = useState<ExplanationStyle>(pi.explanationStyle);
  const [language, setLanguage] = useState(pi.language);
  const [customNotes, setCustomNotes] = useState(pi.customNotes);
  const [saved, setSaved] = useState(false);

  const subjectChoices = getCanonicalSubjectsForGrade(selectedGrade);

  const toggleWeak = (subj: string) => {
    setWeakSubjects((prev) =>
      prev.includes(subj) ? prev.filter((s) => s !== subj) : [...prev, subj]
    );
  };

  const handleSave = () => {
    if (selectedGrade !== grade) onGradeChange(selectedGrade);
    onUpdateSettings({
      personalIntelligence: {
        ...pi,
        weakSubjects,
        explanationStyle,
        language,
        customNotes: customNotes.trim(),
      },
    });
    setSaved(true);
    setTimeout(() => {
      setSaved(false);
      onClose();
    }, 650);
  };

  return (
    <ModalShell
      title="Personal Intelligence"
      subtitle="Automatically guides VidyAI's teaching style in every chat"
      icon={<Sparkles className="w-4 h-4" />}
      onClose={onClose}
    >
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-xs font-bold text-[#1F1E1D]">GSEB Standard</label>
            <select
              value={selectedGrade}
              onChange={(e) => setSelectedGrade(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-xl bg-[#FAF9F5] border border-[#E5E3DC] text-xs font-semibold focus:outline-none focus:border-[#C96442]"
            >
              {Array.from({ length: 12 }, (_, i) => i + 1).map((std) => (
                <option key={std} value={std}>
                  Standard {std}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-[#1F1E1D]">Preferred Language</label>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value as any)}
              className="w-full px-3 py-2 rounded-xl bg-[#FAF9F5] border border-[#E5E3DC] text-xs font-semibold focus:outline-none focus:border-[#C96442]"
            >
              <option value="en">English (Clear)</option>
              <option value="hinglish">Hinglish (Mix)</option>
              <option value="hi">Hindi (हिन्दी)</option>
              <option value="gu">Gujarati (ગુજરાતી)</option>
            </select>
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-bold text-[#1F1E1D]">Preferred Explanation Style</label>
          <div className="grid grid-cols-2 gap-2">
            {[
              { id: 'step-by-step', label: 'Step-by-step', desc: 'Detailed reasoning' },
              { id: 'short-bullets', label: 'Short bullet points', desc: 'Quick revision' },
              { id: 'simple-eli5', label: 'Simple analogies', desc: 'Easy everyday words' },
              { id: 'exam-focused', label: 'GSEB Board exam', desc: 'Keywords & marks' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setExplanationStyle(opt.id as ExplanationStyle)}
                className={`p-2.5 rounded-xl border text-left transition-all ${
                  explanationStyle === opt.id
                    ? 'bg-[#FBF0EB] border-[#C96442] text-[#C96442]'
                    : 'bg-[#FAF9F5] border-[#E5E3DC] text-[#1F1E1D] hover:bg-[#F3F1EC]'
                }`}
              >
                <p className="text-xs font-bold">{opt.label}</p>
                <p className="text-[10px] text-[#6B6862]">{opt.desc}</p>
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-bold text-[#1F1E1D]">Weak Subjects (extra patience &amp; practice)</label>
          <div className="flex flex-wrap gap-1.5">
            {subjectChoices.map((subj) => {
              const active = weakSubjects.includes(subj);
              return (
                <button
                  key={subj}
                  type="button"
                  onClick={() => toggleWeak(subj)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors ${
                    active
                      ? 'bg-[#C96442] border-[#C96442] text-white'
                      : 'bg-[#FAF9F5] border-[#E5E3DC] text-[#6B6862] hover:text-[#1F1E1D]'
                  }`}
                >
                  {subj}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-1">
          <label className="text-xs font-bold text-[#1F1E1D]">Custom Study Notes / Instructions</label>
          <textarea
            value={customNotes}
            onChange={(e) => setCustomNotes(e.target.value)}
            rows={3}
            placeholder="e.g., Give me 2 practice MCQs after every answer. Focus on numericals in Physics."
            className="w-full rounded-xl border border-[#E5E3DC] bg-[#FAF9F5] p-2.5 text-xs focus:outline-none focus:border-[#C96442] resize-none"
          />
        </div>

        <button
          type="button"
          onClick={handleSave}
          className="w-full py-2.5 rounded-xl bg-[#C96442] hover:bg-[#B55535] text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
        >
          {saved ? <Check className="w-4 h-4" /> : null}
          <span>{saved ? 'Saved!' : 'Save Preferences'}</span>
        </button>
      </div>
    </ModalShell>
  );
};

/* ---------------- 4. Avatar Modal ---------------- */
const AvatarModal: React.FC<{
  settings: VidyAISettings;
  user: VidyaUserProfile;
  onUpdateSettings: (patch: Partial<VidyAISettings>) => void;
  onClose: () => void;
}> = ({ settings, user, onUpdateSettings, onClose }) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploadErr, setUploadErr] = useState('');

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setUploadErr('Please select a valid image file (PNG, JPG, or WebP).');
      return;
    }
    setUploadErr('');
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const size = 200;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
        onUpdateSettings({ avatar: { type: 'photo', photoDataUrl: dataUrl } });
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const currentAvatar = settings.avatar;

  return (
    <ModalShell
      title="Avatar"
      subtitle="Displayed in the sidebar profile badge and beside your chat messages"
      icon={<Smile className="w-4 h-4" />}
      onClose={onClose}
    >
      <div className="space-y-4">
        <div className="flex items-center gap-3 p-3 rounded-xl bg-[#FAF9F5] border border-[#E5E3DC]">
          {currentAvatar.type === 'photo' && currentAvatar.photoDataUrl ? (
            <img
              src={currentAvatar.photoDataUrl}
              alt="Custom avatar"
              className="w-14 h-14 rounded-full object-cover border-2 border-[#C96442]"
            />
          ) : currentAvatar.type === 'emoji' && currentAvatar.emoji ? (
            <div className="w-14 h-14 rounded-full bg-[#FBF0EB] border-2 border-[#C96442] flex items-center justify-center text-3xl">
              {currentAvatar.emoji}
            </div>
          ) : (
            <div className="w-14 h-14 rounded-full bg-[#C96442] text-white flex items-center justify-center text-lg font-bold">
              {(user.name || 'S').charAt(0).toUpperCase()}
            </div>
          )}
          <div>
            <p className="text-xs font-bold text-[#1F1E1D]">{user.name || 'GSEB Student'}</p>
            <p className="text-[11px] text-[#6B6862]">Choose an emoji below or upload a photo</p>
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-bold text-[#1F1E1D]">Pick a Study Emoji</p>
          <div className="grid grid-cols-6 gap-2">
            {PRESET_AVATAR_EMOJIS.map((em) => {
              const selected = currentAvatar.type === 'emoji' && currentAvatar.emoji === em;
              return (
                <button
                  key={em}
                  type="button"
                  onClick={() => onUpdateSettings({ avatar: { type: 'emoji', emoji: em } })}
                  className={`h-11 rounded-xl border text-xl flex items-center justify-center transition-all ${
                    selected
                      ? 'bg-[#FBF0EB] border-[#C96442] scale-105 shadow-xs'
                      : 'bg-[#FAF9F5] border-[#E5E3DC] hover:bg-[#F3F1EC]'
                  }`}
                >
                  {em}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap gap-2 pt-1">
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            onChange={handlePhotoUpload}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="flex-1 py-2.5 px-3 rounded-xl bg-[#C96442] hover:bg-[#B55535] text-white text-xs font-bold flex items-center justify-center gap-1.5"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Upload Profile Picture</span>
          </button>
          <button
            type="button"
            onClick={() => onUpdateSettings({ avatar: { type: 'initials' } })}
            className="py-2.5 px-3 rounded-xl bg-[#F3F1EC] hover:bg-[#EAE7DF] border border-[#E5E3DC] text-[#1F1E1D] text-xs font-bold"
          >
            Reset
          </button>
        </div>

        {uploadErr && <p className="text-xs text-rose-600">{uploadErr}</p>}
      </div>
    </ModalShell>
  );
};

/* ---------------- 5. Task Settings Modal ---------------- */
const TaskSettingsModal: React.FC<{
  settings: VidyAISettings;
  onUpdateSettings: (patch: Partial<VidyAISettings>) => void;
  onSocraticDefaultChange: (val: boolean) => void;
  onClose: () => void;
}> = ({ settings, onUpdateSettings, onSocraticDefaultChange, onClose }) => {
  const ts = settings.taskSettings;

  const update = (patch: Partial<typeof ts>) => {
    onUpdateSettings({ taskSettings: { ...ts, ...patch } });
  };

  return (
    <ModalShell
      title="Task settings"
      subtitle="Daily goals, study reminders & default Socratic tutoring behavior"
      icon={<Sparkles className="w-4 h-4" />}
      onClose={onClose}
    >
      <div className="space-y-4">
        <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#FAF9F5] border border-[#E5E3DC] cursor-pointer">
          <div>
            <p className="text-xs font-bold text-[#1F1E1D]">Daily Study Reminders</p>
            <p className="text-[11px] text-[#6B6862]">Keep a consistent revision schedule</p>
          </div>
          <input
            type="checkbox"
            checked={ts.studyReminders}
            onChange={(e) => update({ studyReminders: e.target.checked })}
            className="w-4 h-4 accent-[#C96442]"
          />
        </label>

        {ts.studyReminders && (
          <div className="flex items-center justify-between gap-3 px-3 py-2 rounded-xl bg-white border border-[#E5E3DC]">
            <span className="text-xs font-semibold text-[#1F1E1D]">Reminder Time</span>
            <input
              type="time"
              value={ts.reminderTime}
              onChange={(e) => update({ reminderTime: e.target.value })}
              className="px-2 py-1 rounded-lg bg-[#FAF9F5] border border-[#E5E3DC] text-xs font-semibold"
            />
          </div>
        )}

        <div className="p-3 rounded-xl bg-[#FAF9F5] border border-[#E5E3DC] space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-[#1F1E1D]">Daily Practice Goal</span>
            <span className="font-bold text-[#C96442]">{ts.dailyGoalMinutes} min/day</span>
          </div>
          <input
            type="range"
            min={15}
            max={180}
            step={15}
            value={ts.dailyGoalMinutes}
            onChange={(e) => update({ dailyGoalMinutes: Number(e.target.value) })}
            className="w-full accent-[#C96442]"
          />
          <div className="flex justify-between text-[10px] text-[#949088]">
            <span>15 min</span>
            <span>60 min</span>
            <span>120 min</span>
            <span>180 min</span>
          </div>
        </div>

        <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#FAF9F5] border border-[#E5E3DC] cursor-pointer">
          <div>
            <p className="text-xs font-bold text-[#1F1E1D]">Socratic Mode by Default</p>
            <p className="text-[11px] text-[#6B6862]">Guide with hints before giving final answers</p>
          </div>
          <input
            type="checkbox"
            checked={ts.defaultSocraticMode}
            onChange={(e) => {
              update({ defaultSocraticMode: e.target.checked });
              onSocraticDefaultChange(e.target.checked);
            }}
            className="w-4 h-4 accent-[#C96442]"
          />
        </label>
      </div>
    </ModalShell>
  );
};

/* ---------------- 6. Browser Settings Modal ---------------- */
const BrowserSettingsModal: React.FC<{
  settings: VidyAISettings;
  onUpdateSettings: (patch: Partial<VidyAISettings>) => void;
  onClose: () => void;
}> = ({ settings, onUpdateSettings, onClose }) => {
  const bs = settings.browserSettings;
  return (
    <ModalShell
      title="Browser"
      subtitle="Web image search & child-safety filtering inside Chat"
      icon={<Globe className="w-4 h-4" />}
      onClose={onClose}
    >
      <div className="space-y-4">
        <label className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-[#FAF9F5] border border-[#E5E3DC] cursor-pointer">
          <div>
            <p className="text-xs font-bold text-[#1F1E1D]">Google Image Search in Chat</p>
            <p className="text-[11px] text-[#6B6862]">
              Automatically fetch real diagrams &amp; photos when you ask to see/draw something
            </p>
          </div>
          <input
            type="checkbox"
            checked={bs.enableImageSearchInChat}
            onChange={(e) =>
              onUpdateSettings({
                browserSettings: { ...bs, enableImageSearchInChat: e.target.checked },
              })
            }
            className="w-4 h-4 accent-[#C96442]"
          />
        </label>

        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold text-emerald-900 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-emerald-700" />
              <span>SafeSearch Level</span>
            </p>
            <p className="text-[11px] text-emerald-800 mt-0.5">
              Locked to Strict for all GSEB school student accounts.
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-emerald-600 text-white text-[10px] font-bold uppercase tracking-wide shrink-0">
            Strict
          </span>
        </div>
      </div>
    </ModalShell>
  );
};

/* ---------------- 7. Keyboard Shortcuts Modal ---------------- */
const KeyboardShortcutsModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const shortcuts = [
    { action: 'New Chat', keys: ['Ctrl', 'K'] },
    { action: 'Focus Chat Input', keys: ['Ctrl', 'L'] },
    { action: 'Toggle Chats Sidebar', keys: ['Ctrl', 'B'] },
    { action: 'Keyboard Shortcuts', keys: ['Ctrl', '/'] },
    { action: 'Open Settings Menu', keys: ['Alt', 'S'] },
    { action: 'Close Menu or Modal', keys: ['Esc'] },
  ];

  return (
    <ModalShell
      title="Keyboard shortcuts"
      subtitle="Move faster around VidyAI"
      icon={<Keyboard className="w-4 h-4" />}
      onClose={onClose}
      maxWidth="max-w-md"
    >
      <div className="divide-y divide-[#E5E3DC]">
        {shortcuts.map((sc) => (
          <div key={sc.action} className="py-2.5 flex items-center justify-between gap-3">
            <span className="text-xs font-semibold text-[#1F1E1D]">{sc.action}</span>
            <div className="flex items-center gap-1">
              {sc.keys.map((k) => (
                <kbd
                  key={k}
                  className="px-2 py-0.5 rounded-md bg-[#F3F1EC] border border-[#D7D3C9] text-[10px] font-mono font-bold text-[#1F1E1D]"
                >
                  {k}
                </kbd>
              ))}
            </div>
          </div>
        ))}
      </div>
    </ModalShell>
  );
};

/* ---------------- 8. Import Memory Modal ---------------- */
const ImportMemoryModal: React.FC<{
  settings: VidyAISettings;
  onUpdateSettings: (patch: Partial<VidyAISettings>) => void;
  onClose: () => void;
}> = ({ settings, onUpdateSettings, onClose }) => {
  const [text, setText] = useState(settings.personalIntelligence.importedMemory || '');
  const [saved, setSaved] = useState(false);
  const [err, setErr] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!/\.(txt|json|md)$/i.test(file.name)) {
      setErr('Please upload a .txt, .md, or .json file.');
      return;
    }
    setErr('');
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result || '').slice(0, 6000);
      setText((prev) => (prev.trim() ? `${prev.trim()}\n\n${content}` : content));
    };
    reader.readAsText(file);
  };

  const handleSave = () => {
    onUpdateSettings({
      personalIntelligence: {
        ...settings.personalIntelligence,
        importedMemory: text.trim().slice(0, 6000),
      },
    });
    setSaved(true);
    setTimeout(() => {
      setSaved(false);
      onClose();
    }, 650);
  };

  return (
    <ModalShell
      title="Import memory to VidyAI"
      subtitle="Paste notes or upload a .txt / .json file into your Personal Intelligence profile"
      icon={<Upload className="w-4 h-4" />}
      onClose={onClose}
    >
      <div className="space-y-3.5">
        <input ref={fileRef} type="file" accept=".txt,.json,.md" onChange={handleFile} className="hidden" />
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="w-full py-2.5 rounded-xl border border-dashed border-[#C96442]/50 bg-[#FBF0EB] hover:opacity-90 text-[#C96442] text-xs font-bold flex items-center justify-center gap-1.5"
        >
          <Upload className="w-3.5 h-3.5" />
          <span>Upload .txt or .json file</span>
        </button>

        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={7}
          placeholder="Paste previous study notes, goals, formulas, or AI memory JSON here..."
          className="w-full rounded-xl border border-[#E5E3DC] bg-[#FAF9F5] p-3 text-xs font-mono focus:outline-none focus:border-[#C96442] resize-none"
        />

        {err && <p className="text-xs text-rose-600">{err}</p>}

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleSave}
            className="flex-1 py-2.5 rounded-xl bg-[#C96442] hover:bg-[#B55535] text-white text-xs font-bold flex items-center justify-center gap-1.5"
          >
            {saved && <Check className="w-3.5 h-3.5" />}
            <span>{saved ? 'Imported!' : 'Save to Personal Intelligence'}</span>
          </button>
          {text && (
            <button
              type="button"
              onClick={() => setText('')}
              className="py-2.5 px-3 rounded-xl bg-[#F3F1EC] border border-[#E5E3DC] text-xs font-bold text-[#6B6862]"
            >
              Clear
            </button>
          )}
        </div>
      </div>
    </ModalShell>
  );
};

/* ---------------- 9. Your Public Links Modal ---------------- */
const PublicLinksModal: React.FC<{
  user: VidyaUserProfile;
  grade: number;
  subject: string;
  activeSession: ChatSession | null;
  onClose: () => void;
}> = ({ user, grade, subject, activeSession, onClose }) => {
  const [links, setLinks] = useState<SharedChatLink[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [err, setErr] = useState('');

  const isAuth = Boolean(!user.isGuest);

  useEffect(() => {
    if (!isAuth) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const token = await getFirebaseIdToken();
        if (!token) return;
        const res = await api.getSharedLinks(token);
        if (!cancelled) setLinks(res.shares || []);
      } catch (e: any) {
        if (!cancelled) setErr(e?.message || 'Could not load shared links.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isAuth]);

  const handleShareActive = async () => {
    if (!activeSession || !activeSession.messages?.length) return;
    setCreating(true);
    setErr('');
    try {
      const token = await getFirebaseIdToken(true);
      if (!token) throw new Error('Please sign in to create a public link.');
      const res = await api.createSharedLink(token, {
        title: activeSession.title || 'Shared VidyAI Chat',
        standard: activeSession.standard || `Standard ${grade}`,
        subject: activeSession.subject || subject,
        messages: activeSession.messages,
      });
      setLinks((prev) => [res.share, ...prev]);
    } catch (e: any) {
      setErr(e?.message || 'Failed to create public link.');
    } finally {
      setCreating(false);
    }
  };

  const handleCopy = (share: SharedChatLink) => {
    const fullUrl = `${window.location.origin}${share.path}`;
    navigator.clipboard.writeText(fullUrl);
    setCopiedId(share.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleDelete = async (id: string) => {
    try {
      const token = await getFirebaseIdToken(true);
      if (!token) return;
      const ok = await api.deleteSharedLink(token, id);
      if (ok) setLinks((prev) => prev.filter((item) => item.id !== id));
    } catch {
      setErr('Could not revoke link.');
    }
  };

  return (
    <ModalShell
      title="Your public links"
      subtitle="Manage read-only chat links you've shared"
      icon={<Link2 className="w-4 h-4" />}
      onClose={onClose}
    >
      <div className="space-y-4">
        {!isAuth ? (
          <p className="text-xs text-[#6B6862] p-3 rounded-xl bg-[#FAF9F5] border border-[#E5E3DC]">
            Sign in with Google or Email to create and manage shareable public chat links.
          </p>
        ) : (
          <>
            {activeSession && activeSession.messages?.length > 0 && (
              <button
                type="button"
                onClick={handleShareActive}
                disabled={creating}
                className="w-full py-2.5 rounded-xl bg-[#C96442] hover:bg-[#B55535] text-white text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-60"
              >
                {creating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Share2 className="w-3.5 h-3.5" />}
                <span>Create Public Link for Current Chat</span>
              </button>
            )}

            {err && <p className="text-xs text-rose-600">{err}</p>}

            {loading ? (
              <div className="py-6 flex items-center justify-center gap-2 text-xs text-[#6B6862]">
                <Loader2 className="w-4 h-4 animate-spin text-[#C96442]" />
                <span>Loading links...</span>
              </div>
            ) : links.length === 0 ? (
              <p className="text-xs text-[#949088] text-center py-6">
                You haven&apos;t shared any chats yet.
              </p>
            ) : (
              <div className="space-y-2">
                {links.map((item) => (
                  <div
                    key={item.id}
                    className="p-3 rounded-xl bg-[#FAF9F5] border border-[#E5E3DC] flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#1F1E1D] truncate">{item.title}</p>
                      <p className="text-[10px] text-[#6B6862]">
                        {item.standard} • {item.subject} • {item.message_count ?? 0} messages
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleCopy(item)}
                        className="p-1.5 rounded-lg bg-white border border-[#E5E3DC] text-[#1F1E1D] hover:bg-[#F3F1EC]"
                        title="Copy link"
                      >
                        {copiedId === item.id ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <a
                        href={item.path}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-1.5 rounded-lg bg-white border border-[#E5E3DC] text-[#1F1E1D] hover:bg-[#F3F1EC]"
                        title="Open link"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                      <button
                        type="button"
                        onClick={() => handleDelete(item.id)}
                        className="p-1.5 rounded-lg bg-white border border-[#E5E3DC] text-rose-600 hover:bg-rose-50"
                        title="Delete / revoke link"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </ModalShell>
  );
};

/* ---------------- 10. Send Feedback Modal ---------------- */
const SendFeedbackModal: React.FC<{
  user: VidyaUserProfile;
  onClose: () => void;
}> = ({ onClose }) => {
  const [rating, setRating] = useState(5);
  const [category, setCategory] = useState('general');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);
  const [err, setErr] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (message.trim().length < 2) {
      setErr('Please enter a short note before sending.');
      return;
    }
    setSending(true);
    setErr('');
    try {
      const token = await getFirebaseIdToken();
      await api.submitFeedback({ rating, category, message: message.trim() }, token);
      setDone(true);
      setTimeout(onClose, 1100);
    } catch (ex: any) {
      setErr(ex?.message || 'Could not send feedback right now.');
    } finally {
      setSending(false);
    }
  };

  return (
    <ModalShell
      title="Send feedback"
      subtitle="Help us make VidyAI better for every GSEB student"
      icon={<MessageSquare className="w-4 h-4" />}
      onClose={onClose}
      maxWidth="max-w-md"
    >
      {done ? (
        <div className="py-8 text-center space-y-2">
          <div className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
            <Check className="w-5 h-5" />
          </div>
          <p className="text-sm font-bold text-[#1F1E1D]">Thank you for your feedback!</p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-[#1F1E1D]">Rate your experience</label>
            <div className="flex items-center gap-1.5">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setRating(n)}
                  className="p-1.5 rounded-lg hover:bg-[#F3F1EC] transition-colors"
                  aria-label={`Rate ${n} stars`}
                >
                  <Star
                    className={`w-6 h-6 ${
                      n <= rating ? 'text-amber-500 fill-amber-400' : 'text-[#D7D3C9]'
                    }`}
                  />
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'general', label: 'General' },
              { id: 'bug', label: 'Bug Report' },
              { id: 'feature', label: 'Feature Idea' },
              { id: 'syllabus', label: 'GSEB Content' },
            ].map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCategory(c.id)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border ${
                  category === c.id
                    ? 'bg-[#C96442] border-[#C96442] text-white'
                    : 'bg-[#FAF9F5] border-[#E5E3DC] text-[#6B6862]'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>

          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            rows={4}
            placeholder="Tell us what you love or what we should fix..."
            className="w-full rounded-xl border border-[#E5E3DC] bg-[#FAF9F5] p-3 text-xs focus:outline-none focus:border-[#C96442] resize-none"
          />

          {err && <p className="text-xs text-rose-600">{err}</p>}

          <button
            type="submit"
            disabled={sending}
            className="w-full py-2.5 rounded-xl bg-[#C96442] hover:bg-[#B55535] text-white text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-60"
          >
            {sending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>Submit Feedback</span>
          </button>
        </form>
      )}
    </ModalShell>
  );
};

/* ---------------- 11. Help Centre Modal ---------------- */
const HelpCentreModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const [openIdx, setOpenIdx] = useState<number | null>(0);
  const faqs = [
    {
      q: 'Which classes & board does VidyAI support?',
      a: 'VidyAI is strictly aligned with the Gujarat Board (GSEB) English Medium syllabus for Standards 1 through 12, including textbooks, solved Swadhyay PDFs, blueprints, and timed mock tests.',
    },
    {
      q: 'What is the difference between Free and VidyAI Pro?',
      a: 'Free users get VidyAI Spark, daily chats, textbooks, quizzes, and safe Image Search. VidyAI Pro (₹149/mo) unlocks VidyAI Nova, Pulse, and Apex plus unlimited daily chats and image searches.',
    },
    {
      q: 'How do I see real diagrams or photos in chat?',
      a: 'Ask something like "show me a diagram of water cycle" or "picture of Taj Mahal". VidyAI automatically shows up to 4 SafeSearch-filtered images right above its explanation. You can also open the Image Search tab.',
    },
    {
      q: 'How does Personal Intelligence work?',
      a: 'Save your weak subjects, preferred explanation style (like short bullets or step-by-step), language, or imported notes in Settings → Personal Intelligence. VidyAI uses them automatically on every reply.',
    },
  ];

  return (
    <ModalShell
      title="Help Centre"
      subtitle="Quick-start guide & frequently asked questions"
      icon={<HelpCircle className="w-4 h-4" />}
      onClose={onClose}
    >
      <div className="space-y-2">
        {faqs.map((item, idx) => {
          const isOpen = openIdx === idx;
          return (
            <div key={item.q} className="rounded-xl border border-[#E5E3DC] bg-[#FAF9F5] overflow-hidden">
              <button
                type="button"
                onClick={() => setOpenIdx(isOpen ? null : idx)}
                className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left"
              >
                <span className="text-xs font-bold text-[#1F1E1D]">{item.q}</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-[#949088] shrink-0 transition-transform ${
                    isOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>
              {isOpen && (
                <p className="px-3.5 pb-3 text-[11.5px] text-[#6B6862] leading-relaxed">
                  {item.a}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </ModalShell>
  );
};
