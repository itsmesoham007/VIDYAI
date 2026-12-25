'use client';

import React from 'react';
import { VidyAIIcon } from '@/components/VidyAILogo';

export interface LoadingScreenProps {
  /** Status message displayed beneath the brand wordmark */
  message?: string;
  /** Optional deterministic progress (0–100); omits for smooth indeterminate animation */
  progress?: number;
  /** Smooth fade-out transition before unmounting */
  isExiting?: boolean;
}

export const LoadingScreen: React.FC<LoadingScreenProps> = ({
  message = 'Preparing your VidyAI classroom...',
  progress,
  isExiting = false,
}) => {
  const hasProgress = typeof progress === 'number';
  const clampedProgress = hasProgress ? Math.max(0, Math.min(100, progress)) : 0;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading VidyAI"
      className={`fixed inset-0 z-[100] bg-[#FAF9F5] text-[#1F1E1D] flex flex-col items-center justify-between px-6 py-8 select-none overflow-hidden transition-opacity duration-300 ease-out ${
        isExiting ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Subtle ambient warmth matching VidyAI palette */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="absolute -top-32 left-1/2 -translate-x-1/2 w-[560px] h-[360px] bg-[#C96442]/10 blur-[110px] rounded-full" />
        <div className="absolute -bottom-32 left-1/2 -translate-x-1/2 w-[480px] h-[300px] bg-[#E27B5B]/10 blur-[100px] rounded-full" />
        <div className="absolute inset-0 bg-[radial-gradient(#1F1E1D_1px,transparent_1px)] [background-size:28px_28px] opacity-[0.025]" />
      </div>

      {/* Top spacer for balanced vertical centering */}
      <div className="h-4" aria-hidden="true" />

      {/* Center brand mark + progress */}
      <div className="relative z-10 flex flex-col items-center text-center w-full max-w-sm">
        {/* Logo container with subtle terracotta orbital spinner */}
        <div className="relative w-28 h-28 flex items-center justify-center mb-6">
          <div
            className="absolute inset-0 rounded-full border-2 border-[#E5E3DC]"
            aria-hidden="true"
          />
          <div
            className="absolute inset-0 rounded-full border-2 border-transparent border-t-[#C96442] border-r-[#E27B5B]/60 animate-spin"
            style={{ animationDuration: '1.15s' }}
            aria-hidden="true"
          />
          <div className="relative w-20 h-20 rounded-2xl bg-white border border-[#E5E3DC] shadow-sm flex items-center justify-center">
            <VidyAIIcon size={52} alt="VidyAI" />
          </div>
        </div>

        {/* Brand name */}
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#1F1E1D]">
          VidyAI
        </h1>
        <p className="mt-1 text-xs font-medium text-[#6B6862]">
          GSEB English Medium • Standards 1 to 12
        </p>

        {/* Progress track */}
        <div className="w-full max-w-[240px] mt-7">
          <div className="h-1.5 w-full rounded-full bg-[#EAE7DF] overflow-hidden relative">
            {hasProgress ? (
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#C96442] to-[#E27B5B] transition-all duration-300 ease-out"
                style={{ width: `${clampedProgress}%` }}
              />
            ) : (
              <div className="absolute inset-y-0 w-2/5 rounded-full bg-gradient-to-r from-[#C96442] to-[#E27B5B] animate-loadingShimmer" />
            )}
          </div>

          <div className="mt-3 flex items-center justify-between gap-2 text-xs text-[#6B6862]">
            <span className="font-medium truncate">{message}</span>
            {hasProgress && (
              <span className="font-mono text-[11px] font-semibold text-[#C96442] shrink-0">
                {Math.round(clampedProgress)}%
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Subtle footer */}
      <p className="relative z-10 text-[11px] font-medium text-[#949088]">
        Gujarat Board AI Teacher • Powered by Google Gemini
      </p>
    </div>
  );
};

export default LoadingScreen;
