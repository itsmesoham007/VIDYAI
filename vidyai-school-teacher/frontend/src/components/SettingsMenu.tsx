'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  Settings,
  Clock,
  BadgeCheck,
  Sparkles,
  UserCog,
  Smile,
  SunMedium,
  Moon,
  Monitor,
  Wand2,
  Globe,
  Code2,
  Keyboard,
  Upload,
  Link2,
  MessageSquare,
  HelpCircle,
  ChevronRight,
  Check,
} from 'lucide-react';
import { VidyAISettings, ThemeMode } from '@/lib/settings';
import { ActiveSettingsModal } from '@/components/SettingsModals';

interface SettingsMenuProps {
  isOpen: boolean;
  onToggle: () => void;
  onClose: () => void;
  settings: VidyAISettings;
  isPro: boolean;
  onThemeChange: (theme: ThemeMode) => void;
  onToggleDeveloperMode: () => void;
  onOpenModal: (modal: ActiveSettingsModal) => void;
  onOpenUpgrade: () => void;
}

export const SettingsMenu: React.FC<SettingsMenuProps> = ({
  isOpen,
  onToggle,
  onClose,
  settings,
  isPro,
  onThemeChange,
  onToggleDeveloperMode,
  onOpenModal,
  onOpenUpgrade,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [openSubmenu, setOpenSubmenu] = useState<'theme' | 'help' | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setOpenSubmenu(null);
      return;
    }

    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [isOpen, onClose]);

  const handleItemModal = (modal: ActiveSettingsModal) => {
    onClose();
    onOpenModal(modal);
  };

  const itemClass =
    'w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-[#1F1E1D] hover:bg-[#F3F1EC] transition-colors text-left';

  return (
    <div ref={containerRef} className="relative">
      {/* Trigger Button at Bottom of Chats Sidebar */}
      <button
        type="button"
        onClick={onToggle}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        className={`w-full py-1.5 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-all shadow-2xs ${
          isOpen
            ? 'bg-[#C96442] border-[#C96442] text-white'
            : 'bg-white hover:bg-[#FAF9F5] text-[#1F1E1D] border-[#E5E3DC]'
        }`}
        title="Open Settings (Alt+S)"
      >
        <Settings className={`w-3.5 h-3.5 ${isOpen ? 'rotate-45' : ''} transition-transform`} />
        <span>Settings</span>
      </button>

      {/* Popover Card */}
      {isOpen && (
        <div
          role="menu"
          aria-label="VidyAI Settings"
          className="fixed md:absolute left-3 right-3 md:left-0 md:right-auto bottom-14 md:bottom-full md:mb-2 md:w-72 bg-white border border-[#E5E3DC] rounded-2xl shadow-2xl p-2 z-[95] space-y-1.5 animate-fadeIn max-h-[78vh] overflow-y-auto md:overflow-visible"
        >
          {/* Section 1: Account */}
          <div>
            <p className="px-3 pt-1 pb-1 text-[10px] font-bold uppercase tracking-wider text-[#949088]">
              Account
            </p>
            <div className="space-y-0.5">
              <button type="button" role="menuitem" onClick={() => handleItemModal('usage')} className={itemClass}>
                <span className="flex items-center gap-2.5">
                  <Clock className="w-4 h-4 text-[#6B6862]" />
                  <span>Usage limits</span>
                </span>
              </button>

              <button type="button" role="menuitem" onClick={() => handleItemModal('subscription')} className={itemClass}>
                <span className="flex items-center gap-2.5">
                  <BadgeCheck className="w-4 h-4 text-[#6B6862]" />
                  <span>Manage subscription</span>
                </span>
              </button>

              {!isPro && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onClose();
                    onOpenUpgrade();
                  }}
                  className="w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-[#C96442] bg-[#FBF0EB] hover:opacity-90 transition-opacity text-left"
                >
                  <span className="flex items-center gap-2.5">
                    <Sparkles className="w-4 h-4 text-[#C96442]" />
                    <span>Upgrade to VidyAI Pro</span>
                  </span>
                </button>
              )}
            </div>
          </div>

          <div className="border-t border-[#E5E3DC]" />

          {/* Section 2: Preferences */}
          <div>
            <p className="px-3 pt-1 pb-1 text-[10px] font-bold uppercase tracking-wider text-[#949088]">
              Preferences
            </p>
            <div className="space-y-0.5">
              <button
                type="button"
                role="menuitem"
                onClick={() => handleItemModal('personal_intelligence')}
                className={itemClass}
              >
                <span className="flex items-center gap-2.5">
                  <UserCog className="w-4 h-4 text-[#6B6862]" />
                  <span>Personal Intelligence</span>
                </span>
              </button>

              <button type="button" role="menuitem" onClick={() => handleItemModal('avatar')} className={itemClass}>
                <span className="flex items-center gap-2.5">
                  <Smile className="w-4 h-4 text-[#6B6862]" />
                  <span>Avatar</span>
                </span>
              </button>

              {/* Theme > Flyout Submenu */}
              <div
                className="relative"
                onMouseEnter={() => {
                  if (typeof window !== 'undefined' && window.innerWidth >= 768) {
                    setOpenSubmenu('theme');
                  }
                }}
                onMouseLeave={() => {
                  if (typeof window !== 'undefined' && window.innerWidth >= 768) {
                    setOpenSubmenu(null);
                  }
                }}
              >
                <button
                  type="button"
                  role="menuitem"
                  aria-expanded={openSubmenu === 'theme'}
                  onClick={() => setOpenSubmenu((prev) => (prev === 'theme' ? null : 'theme'))}
                  className={itemClass}
                >
                  <span className="flex items-center gap-2.5">
                    <SunMedium className="w-4 h-4 text-[#6B6862]" />
                    <span>Theme</span>
                  </span>
                  <ChevronRight
                    className={`w-3.5 h-3.5 text-[#949088] transition-transform ${
                      openSubmenu === 'theme' ? 'rotate-90 md:rotate-0' : ''
                    }`}
                  />
                </button>

                {openSubmenu === 'theme' && (
                  <div className="mt-1 ml-6 md:ml-0 md:mt-0 md:absolute md:left-full md:bottom-0 md:pl-2 z-[98]">
                    <div className="md:w-44 bg-[#FAF9F5] md:bg-white border border-[#E5E3DC] rounded-xl md:rounded-2xl shadow-lg p-1.5 space-y-0.5 animate-fadeIn">
                      {[
                        { id: 'light' as ThemeMode, label: 'Light', icon: <SunMedium className="w-3.5 h-3.5" /> },
                        { id: 'dark' as ThemeMode, label: 'Dark', icon: <Moon className="w-3.5 h-3.5" /> },
                        { id: 'system' as ThemeMode, label: 'System', icon: <Monitor className="w-3.5 h-3.5" /> },
                      ].map((t) => {
                        const active = settings.theme === t.id;
                        return (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => {
                              onThemeChange(t.id);
                              setOpenSubmenu(null);
                            }}
                            className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                              active
                                ? 'bg-[#FBF0EB] text-[#C96442] font-bold'
                                : 'text-[#1F1E1D] hover:bg-[#F3F1EC]'
                            }`}
                          >
                            <span className="flex items-center gap-2">
                              {t.icon}
                              <span>{t.label}</span>
                            </span>
                            {active && <Check className="w-3.5 h-3.5" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              <button
                type="button"
                role="menuitem"
                onClick={() => handleItemModal('task_settings')}
                className={itemClass}
              >
                <span className="flex items-center gap-2.5">
                  <Wand2 className="w-4 h-4 text-[#6B6862]" />
                  <span>Task settings</span>
                </span>
              </button>

              <button type="button" role="menuitem" onClick={() => handleItemModal('browser')} className={itemClass}>
                <span className="flex items-center gap-2.5">
                  <Globe className="w-4 h-4 text-[#6B6862]" />
                  <span>Browser</span>
                </span>
              </button>

              {/* Developer Mode Toggle Switch */}
              <button
                type="button"
                role="menuitemcheckbox"
                aria-checked={settings.developerMode}
                onClick={onToggleDeveloperMode}
                className={itemClass}
              >
                <span className="flex items-center gap-2.5">
                  <Code2 className="w-4 h-4 text-[#6B6862]" />
                  <span>Developer Mode</span>
                </span>
                <span
                  className={`w-8 h-[18px] p-0.5 rounded-full transition-colors flex items-center ${
                    settings.developerMode ? 'bg-[#C96442] justify-end' : 'bg-[#D7D3C9] justify-start'
                  }`}
                >
                  <span className="w-3.5 h-3.5 rounded-full bg-white shadow-xs block" />
                </span>
              </button>

              <button type="button" role="menuitem" onClick={() => handleItemModal('shortcuts')} className={itemClass}>
                <span className="flex items-center gap-2.5">
                  <Keyboard className="w-4 h-4 text-[#6B6862]" />
                  <span>Keyboard shortcuts</span>
                </span>
                <kbd className="text-[10px] font-mono text-[#949088] bg-[#FAF9F5] border border-[#E5E3DC] px-1.5 py-0.5 rounded">
                  Ctrl+/
                </kbd>
              </button>
            </div>
          </div>

          <div className="border-t border-[#E5E3DC]" />

          {/* Section 3: Data and privacy */}
          <div>
            <p className="px-3 pt-1 pb-1 text-[10px] font-bold uppercase tracking-wider text-[#949088]">
              Data and privacy
            </p>
            <div className="space-y-0.5">
              <button
                type="button"
                role="menuitem"
                onClick={() => handleItemModal('import_memory')}
                className={itemClass}
              >
                <span className="flex items-center gap-2.5">
                  <Upload className="w-4 h-4 text-[#6B6862]" />
                  <span>Import memory to VidyAI</span>
                </span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => handleItemModal('public_links')}
                className={itemClass}
              >
                <span className="flex items-center gap-2.5">
                  <Link2 className="w-4 h-4 text-[#6B6862]" />
                  <span>Your public links</span>
                </span>
              </button>

              <button type="button" role="menuitem" onClick={() => handleItemModal('feedback')} className={itemClass}>
                <span className="flex items-center gap-2.5">
                  <MessageSquare className="w-4 h-4 text-[#6B6862]" />
                  <span>Send feedback</span>
                </span>
              </button>

              {/* Help > Flyout Submenu */}
              <div
                className="relative"
                onMouseEnter={() => {
                  if (typeof window !== 'undefined' && window.innerWidth >= 768) {
                    setOpenSubmenu('help');
                  }
                }}
                onMouseLeave={() => {
                  if (typeof window !== 'undefined' && window.innerWidth >= 768) {
                    setOpenSubmenu(null);
                  }
                }}
              >
                <button
                  type="button"
                  role="menuitem"
                  aria-expanded={openSubmenu === 'help'}
                  onClick={() => setOpenSubmenu((prev) => (prev === 'help' ? null : 'help'))}
                  className={itemClass}
                >
                  <span className="flex items-center gap-2.5">
                    <HelpCircle className="w-4 h-4 text-[#6B6862]" />
                    <span>Help</span>
                  </span>
                  <ChevronRight
                    className={`w-3.5 h-3.5 text-[#949088] transition-transform ${
                      openSubmenu === 'help' ? 'rotate-90 md:rotate-0' : ''
                    }`}
                  />
                </button>

                {openSubmenu === 'help' && (
                  <div className="mt-1 ml-6 md:ml-0 md:mt-0 md:absolute md:left-full md:bottom-0 md:pl-2 z-[98]">
                    <div className="md:w-44 bg-[#FAF9F5] md:bg-white border border-[#E5E3DC] rounded-xl md:rounded-2xl shadow-lg p-1.5 space-y-0.5 animate-fadeIn">
                      <button
                        type="button"
                        onClick={() => {
                          setOpenSubmenu(null);
                          handleItemModal('help_centre');
                        }}
                        className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#1F1E1D] hover:bg-[#F3F1EC]"
                      >
                        <HelpCircle className="w-3.5 h-3.5 text-[#C96442]" />
                        <span>Help Centre</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SettingsMenu;
