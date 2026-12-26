'use client';

import React, { useState, useEffect, useRef } from 'react';
import { ChevronDown, Check, Sparkles, Brain, Atom, Zap, Lock, Crown } from 'lucide-react';
import {
  GeminiModelId,
  DEFAULT_GEMINI_MODEL,
  GEMINI_MODEL_OPTIONS,
  GeminiModelOption,
} from '@/lib/api';

interface ModelSelectorProps {
  value: GeminiModelId;
  onChange: (modelId: GeminiModelId) => void;
  disabled?: boolean;
  isPro?: boolean;
  onRequirePro?: (option: GeminiModelOption) => void;
}

const getModelIcon = (id: GeminiModelId, className = 'w-3.5 h-3.5') => {
  switch (id) {
    case 'gemini-helium':
      return <Sparkles className={className} />;
    case 'gemini-4-neon':
      return <Brain className={className} />;
    case 'gemini-4-carbon':
      return <Atom className={className} />;
    case 'gemini-3.5-flash-lite':
      return <Zap className={className} />;
  }
};

export const ModelSelector: React.FC<ModelSelectorProps> = ({
  value,
  onChange,
  disabled = false,
  isPro = false,
  onRequirePro,
}) => {
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const activeOption: GeminiModelOption =
    GEMINI_MODEL_OPTIONS.find((opt) => opt.id === value) ||
    GEMINI_MODEL_OPTIONS.find((opt) => opt.id === DEFAULT_GEMINI_MODEL) ||
    GEMINI_MODEL_OPTIONS[0];

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };
    const handlePointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handlePointerDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handlePointerDown);
    };
  }, [isOpen]);

  const handleSelect = (option: GeminiModelOption) => {
    if (option.requiresPro && !isPro) {
      setIsOpen(false);
      onRequirePro?.(option);
      return;
    }
    onChange(option.id);
    setIsOpen(false);
  };

  return (
    <div ref={containerRef} className="relative inline-block">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setIsOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-label={`Select VidyAI model (current: ${activeOption.label})`}
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border transition-all select-none ${
          isOpen
            ? 'bg-white border-[#C96442]/50 text-[#1F1E1D] shadow-sm ring-2 ring-[#C96442]/10'
            : 'bg-[#F3F1EC] hover:bg-[#EAE7DF] border-[#E5E3DC] text-[#1F1E1D]'
        } ${disabled ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}`}
      >
        <span className="text-[#C96442]">{getModelIcon(activeOption.id, 'w-3.5 h-3.5')}</span>
        <span>{activeOption.label}</span>
        {activeOption.requiresPro && (
          <span className="inline-flex items-center gap-0.5 text-[9px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200/80">
            <Crown className="w-2.5 h-2.5" />
            Pro
          </span>
        )}
        <span className="hidden sm:inline text-[10px] font-medium text-[#6B6862]">
          • {activeOption.subtitle}
        </span>
        <ChevronDown
          className={`w-3 h-3 text-[#949088] transition-transform duration-150 ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {isOpen && (
        <div
          role="listbox"
          aria-label="VidyAI models"
          className="absolute left-0 bottom-full mb-2 w-72 sm:w-80 bg-white border border-[#E5E3DC] rounded-2xl shadow-xl p-1.5 z-50 animate-fadeIn"
        >
          <div className="px-2.5 py-1.5 flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#949088]">
              Choose VidyAI Model
            </span>
            {isPro && (
              <span className="inline-flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800">
                <Crown className="w-2.5 h-2.5" />
                Pro Active
              </span>
            )}
          </div>

          <div className="space-y-0.5">
            {GEMINI_MODEL_OPTIONS.map((option) => {
              const isLocked = Boolean(option.requiresPro && !isPro);
              const isSelected = option.id === activeOption.id && !isLocked;

              return (
                <button
                  key={option.id}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => handleSelect(option)}
                  className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-xl text-left transition-colors ${
                    isSelected
                      ? 'bg-[#FBF1ED] text-[#1F1E1D]'
                      : isLocked
                      ? 'hover:bg-amber-50/70 text-[#1F1E1D]'
                      : 'hover:bg-[#FAF9F5] text-[#1F1E1D]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 border ${
                        isSelected
                          ? 'bg-[#C96442] text-white border-[#C96442]'
                          : isLocked
                          ? 'bg-amber-50 text-amber-700 border-amber-200'
                          : 'bg-[#F3F1EC] text-[#C96442] border-[#E5E3DC]'
                      }`}
                    >
                      {getModelIcon(option.id, 'w-3.5 h-3.5')}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs font-bold text-[#1F1E1D]">
                          {option.label}
                        </span>
                        {option.isDefault && (
                          <span className="text-[9px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded-full bg-[#C96442]/10 text-[#C96442]">
                            Default
                          </span>
                        )}
                        {option.requiresPro && (
                          <span className="inline-flex items-center gap-0.5 text-[9px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded-full bg-gradient-to-r from-amber-100 to-orange-100 text-amber-900 border border-amber-300/70">
                            <Crown className="w-2.5 h-2.5 text-amber-600" />
                            PRO
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-[#6B6862] truncate">
                        {option.subtitle}
                      </p>
                    </div>
                  </div>

                  {isLocked ? (
                    <Lock className="w-3.5 h-3.5 text-amber-600 shrink-0" aria-label="Pro required" />
                  ) : isSelected ? (
                    <Check className="w-4 h-4 text-[#C96442] shrink-0" />
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export default ModelSelector;
