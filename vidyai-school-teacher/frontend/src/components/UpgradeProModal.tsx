'use client';

import React, { useState, useEffect } from 'react';
import {
  X,
  Crown,
  Check,
  Sparkles,
  Zap,
  Brain,
  Atom,
  ShieldCheck,
  Loader2,
  AlertCircle,
  LogIn,
} from 'lucide-react';
import { api, UserSubscription } from '@/lib/api';
import { VidyaUserProfile, getFirebaseIdToken } from '@/lib/firebase';

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, any>) => {
      open: () => void;
      on: (event: string, callback: (resp: any) => void) => void;
    };
  }
}

const RAZORPAY_SCRIPT_SRC = 'https://checkout.razorpay.com/v1/checkout.js';
let razorpayLoadPromise: Promise<boolean> | null = null;

function loadRazorpayCheckoutScript(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);
  if (razorpayLoadPromise) return razorpayLoadPromise;

  razorpayLoadPromise = new Promise((resolve) => {
    const existing = document.querySelector(`script[src="${RAZORPAY_SCRIPT_SRC}"]`) as HTMLScriptElement | null;
    if (existing) {
      existing.addEventListener('load', () => resolve(Boolean(window.Razorpay)));
      existing.addEventListener('error', () => resolve(false));
      return;
    }

    const script = document.createElement('script');
    script.src = RAZORPAY_SCRIPT_SRC;
    script.async = true;
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => {
      razorpayLoadPromise = null;
      resolve(false);
    };
    document.body.appendChild(script);
  });

  return razorpayLoadPromise;
}

interface UpgradeProModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: VidyaUserProfile | null;
  subscription?: UserSubscription | null;
  lockedModelName?: string;
  onSubscriptionUpdated: (subscription: UserSubscription) => void;
  onRequireSignIn?: () => void;
}

export const UpgradeProModal: React.FC<UpgradeProModalProps> = ({
  isOpen,
  onClose,
  user,
  subscription,
  lockedModelName,
  onSubscriptionUpdated,
  onRequireSignIn,
}) => {
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [successMessage, setSuccessMessage] = useState<string>('');

  const isPro = Boolean(subscription?.is_pro || user?.is_pro);

  useEffect(() => {
    if (!isOpen) {
      setErrorMessage('');
      setStatusMessage('');
      setSuccessMessage('');
      setIsProcessing(false);
      return;
    }
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isProcessing) {
        onClose();
      }
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [isOpen, isProcessing, onClose]);

  if (!isOpen) return null;

  const formattedExpiry = subscription?.pro_expires_at
    ? new Date(subscription.pro_expires_at).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : null;

  const handleSubscribe = async () => {
    setErrorMessage('');
    setSuccessMessage('');

    if (!user || user.isGuest) {
      setErrorMessage('Please sign in with Google or Email first so your VidyAI Pro plan stays linked to your account.');
      return;
    }

    setIsProcessing(true);
    setStatusMessage('Preparing secure checkout...');

    try {
      const token = await getFirebaseIdToken(true);
      if (!token) {
        setErrorMessage('Your session expired. Please sign in again to subscribe.');
        setIsProcessing(false);
        setStatusMessage('');
        return;
      }

      const [sdkLoaded, checkout] = await Promise.all([
        loadRazorpayCheckoutScript(),
        api.createProSubscription(token),
      ]);

      if (!sdkLoaded || !window.Razorpay) {
        throw new Error('Could not load Razorpay Checkout. Please check your internet connection and try again.');
      }

      setStatusMessage('Opening Razorpay Checkout...');

      const options: Record<string, any> = {
        key: checkout.key_id,
        name: checkout.name || 'VidyAI Pro',
        description: checkout.description || 'Unlock VidyAI Nova, Pulse & Apex',
        image: '/icon-192.png',
        prefill: {
          name: user.name || '',
          email: user.email || '',
        },
        theme: {
          color: '#C96442',
        },
        modal: {
          ondismiss: () => {
            setIsProcessing(false);
            setStatusMessage('');
          },
        },
        handler: async (response: {
          razorpay_payment_id: string;
          razorpay_signature: string;
          razorpay_subscription_id?: string;
          razorpay_order_id?: string;
        }) => {
          try {
            setStatusMessage('Verifying payment with VidyAI...');
            const freshToken = (await getFirebaseIdToken(true)) || token;
            const verified = await api.verifyProPayment(freshToken, {
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
              razorpay_subscription_id: response.razorpay_subscription_id || checkout.subscription_id || undefined,
              razorpay_order_id: response.razorpay_order_id || checkout.order_id || undefined,
            });
            onSubscriptionUpdated(verified.subscription);
            setStatusMessage('');
            setSuccessMessage('Welcome to VidyAI Pro! VidyAI Nova, Pulse, and Apex are now unlocked.');
          } catch (verifyErr: any) {
            setStatusMessage('');
            setErrorMessage(
              verifyErr?.message ||
                'Payment received, but verification failed. Please refresh in a moment or contact support.'
            );
          } finally {
            setIsProcessing(false);
          }
        },
      };

      if (checkout.mode === 'subscription' && checkout.subscription_id) {
        options.subscription_id = checkout.subscription_id;
      } else if (checkout.order_id) {
        options.order_id = checkout.order_id;
        options.amount = checkout.amount_paise;
        options.currency = checkout.currency || 'INR';
      }

      const rzp = new window.Razorpay(options);
      rzp.on('payment.failed', (failResp: any) => {
        const desc = failResp?.error?.description || 'Payment was declined or interrupted. No charge was confirmed.';
        setErrorMessage(desc);
        setIsProcessing(false);
        setStatusMessage('');
      });
      rzp.open();
    } catch (err: any) {
      setErrorMessage(err?.message || 'Unable to start Razorpay checkout right now.');
      setIsProcessing(false);
      setStatusMessage('');
    }
  };

  return (
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-[#1F1E1D]/50 backdrop-blur-xs animate-fadeIn"
      role="dialog"
      aria-modal="true"
      aria-labelledby="upgrade-pro-title"
    >
      <div className="relative w-full max-w-2xl bg-[#FAF9F5] border border-[#E5E3DC] rounded-3xl shadow-2xl overflow-hidden max-h-[92vh] overflow-y-auto">
        {/* Top Accent Header */}
        <div className="relative px-6 pt-6 pb-5 bg-gradient-to-br from-[#FBF1ED] via-[#FAF9F5] to-[#FEF3C7]/40 border-b border-[#E5E3DC]">
          <button
            type="button"
            onClick={onClose}
            disabled={isProcessing}
            className="absolute right-4 top-4 p-2 rounded-full text-[#6B6862] hover:text-[#1F1E1D] hover:bg-white/80 transition-colors disabled:opacity-50"
            aria-label="Close upgrade modal"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 border border-amber-300/70 text-[10px] font-bold uppercase tracking-wider mb-3">
            <Crown className="w-3 h-3 text-amber-600" />
            <span>VidyAI Pro</span>
          </div>

          <h2 id="upgrade-pro-title" className="text-xl sm:text-2xl font-bold text-[#1F1E1D] tracking-tight">
            {isPro ? 'Your VidyAI Pro Plan is Active' : 'Upgrade to VidyAI Pro'}
          </h2>
          <p className="text-xs sm:text-sm text-[#6B6862] mt-1 max-w-lg">
            {isPro
              ? `Enjoy full access to VidyAI Nova, Pulse, and Apex${formattedExpiry ? ` until ${formattedExpiry}` : ''}.`
              : lockedModelName
              ? `${lockedModelName} requires VidyAI Pro. Unlock faster everyday study, deeper explanations, and our strongest math & science tutor.`
              : 'Unlock VidyAI Nova, Pulse & Apex for faster everyday study, deeper GSEB board explanations, and step-by-step mastery.'}
          </p>
        </div>

        {/* Comparison Body */}
        <div className="p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {/* Free Plan Card */}
            <div className="rounded-2xl bg-white border border-[#E5E3DC] p-4 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-sm font-bold text-[#1F1E1D]">Free</span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#F3F1EC] text-[#6B6862]">
                    {isPro ? 'Included' : 'Current'}
                  </span>
                </div>
                <div className="flex items-baseline gap-1 mb-4">
                  <span className="text-2xl font-bold text-[#1F1E1D]">₹0</span>
                  <span className="text-xs text-[#6B6862]">/ month</span>
                </div>

                <ul className="space-y-2.5 text-xs text-[#4A4844]">
                  <li className="flex items-start gap-2">
                    <Zap className="w-3.5 h-3.5 text-[#C96442] shrink-0 mt-0.5" />
                    <span><strong>VidyAI Spark</strong> — Instant &amp; lightweight</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                    <span>GSEB Std 1–12 textbooks, quizzes &amp; notebook</span>
                  </li>
                </ul>
              </div>
            </div>

            {/* Pro Plan Card */}
            <div className="rounded-2xl bg-white border-2 border-[#C96442] p-4 shadow-md relative flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-sm font-bold text-[#1F1E1D] inline-flex items-center gap-1.5">
                    <Crown className="w-3.5 h-3.5 text-amber-600" />
                    VidyAI Pro
                  </span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#C96442] text-white">
                    {isPro ? 'Active' : 'Popular'}
                  </span>
                </div>
                <div className="flex items-baseline gap-1 mb-4">
                  <span className="text-2xl font-bold text-[#1F1E1D]">₹149</span>
                  <span className="text-xs text-[#6B6862]">/ month</span>
                </div>

                <ul className="space-y-2.5 text-xs text-[#1F1E1D]">
                  <li className="flex items-start gap-2">
                    <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                    <span>Everything in Free (VidyAI Spark)</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Sparkles className="w-3.5 h-3.5 text-[#C96442] shrink-0 mt-0.5" />
                    <span><strong>VidyAI Nova</strong> — Fast everyday study</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Brain className="w-3.5 h-3.5 text-[#C96442] shrink-0 mt-0.5" />
                    <span><strong>VidyAI Pulse</strong> — Deeper explanations</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Atom className="w-3.5 h-3.5 text-[#C96442] shrink-0 mt-0.5" />
                    <span><strong>VidyAI Apex</strong> — Hardest math &amp; science</span>
                  </li>
                </ul>
              </div>
            </div>
          </div>

          {/* Feedback Banners */}
          {successMessage && (
            <div className="flex items-start gap-2 px-3.5 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 font-medium">
              <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>{successMessage}</span>
            </div>
          )}

          {errorMessage && (
            <div className="flex items-start gap-2 px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* CTA Section */}
          {isPro ? (
            <button
              type="button"
              onClick={onClose}
              className="w-full py-3 rounded-2xl bg-[#1F1E1D] hover:bg-[#33312F] text-white text-sm font-bold transition-colors"
            >
              Start Using Nova, Pulse &amp; Apex
            </button>
          ) : user?.isGuest || !user ? (
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onRequireSignIn?.();
                }}
                className="w-full py-3 rounded-2xl bg-[#C96442] hover:bg-[#B55535] text-white text-sm font-bold transition-colors flex items-center justify-center gap-2 shadow-sm"
              >
                <LogIn className="w-4 h-4" />
                <span>Sign In with Google / Email to Subscribe</span>
              </button>
              <p className="text-center text-[11px] text-[#6B6862]">
                Your Pro plan is linked securely to your account so it unlocks on every device.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={handleSubscribe}
                disabled={isProcessing}
                className="w-full py-3 rounded-2xl bg-[#C96442] hover:bg-[#B55535] disabled:opacity-70 text-white text-sm font-bold transition-all flex items-center justify-center gap-2 shadow-sm"
              >
                {isProcessing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>{statusMessage || 'Processing...'}</span>
                  </>
                ) : (
                  <>
                    <Crown className="w-4 h-4" />
                    <span>Subscribe with UPI / Card — ₹149/month</span>
                  </>
                )}
              </button>

              <div className="flex items-center justify-center gap-1.5 text-[11px] text-[#6B6862]">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                <span>Secured by Razorpay • UPI, Debit/Credit Cards &amp; NetBanking • Cancel anytime</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default UpgradeProModal;
