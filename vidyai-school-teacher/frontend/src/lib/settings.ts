// VidyAI Client Settings & Preferences Store (localStorage persisted)

export type ThemeMode = 'light' | 'dark' | 'system';

export type ExplanationStyle =
  | 'step-by-step'
  | 'short-bullets'
  | 'simple-eli5'
  | 'exam-focused';

export interface PersonalIntelligenceSettings {
  weakSubjects: string[];
  explanationStyle: ExplanationStyle;
  language: 'en' | 'hinglish' | 'hi' | 'gu';
  customNotes: string;
  importedMemory: string;
}

export interface TaskSettings {
  studyReminders: boolean;
  reminderTime: string;
  dailyGoalMinutes: number;
  defaultSocraticMode: boolean;
}

export interface BrowserSettings {
  enableImageSearchInChat: boolean;
  safeSearchLevel: 'strict'; // Always locked to strict for school students
}

export interface AvatarSettings {
  type: 'initials' | 'emoji' | 'photo';
  emoji?: string;
  photoDataUrl?: string;
}

export interface VidyAISettings {
  theme: ThemeMode;
  developerMode: boolean;
  personalIntelligence: PersonalIntelligenceSettings;
  taskSettings: TaskSettings;
  browserSettings: BrowserSettings;
  avatar: AvatarSettings;
}

export const SETTINGS_STORAGE_KEY = 'vidyai_settings_v1';

export const PRESET_AVATAR_EMOJIS: string[] = [
  '🎓', '🚀', '📚', '🧠', '🔬', '🌟', '🦉', '🐯', '🦁', '🎨', '⚡', '🌱',
];

export const DEFAULT_SETTINGS: VidyAISettings = {
  theme: 'light',
  developerMode: false,
  personalIntelligence: {
    weakSubjects: [],
    explanationStyle: 'step-by-step',
    language: 'en',
    customNotes: '',
    importedMemory: '',
  },
  taskSettings: {
    studyReminders: false,
    reminderTime: '18:00',
    dailyGoalMinutes: 45,
    defaultSocraticMode: true,
  },
  browserSettings: {
    enableImageSearchInChat: true,
    safeSearchLevel: 'strict',
  },
  avatar: {
    type: 'initials',
  },
};

export function loadSettings(): VidyAISettings {
  if (typeof window === 'undefined') return DEFAULT_SETTINGS;
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw);
    return {
      theme: parsed?.theme === 'dark' || parsed?.theme === 'system' ? parsed.theme : 'light',
      developerMode: Boolean(parsed?.developerMode),
      personalIntelligence: {
        weakSubjects: Array.isArray(parsed?.personalIntelligence?.weakSubjects)
          ? parsed.personalIntelligence.weakSubjects.filter((s: unknown) => typeof s === 'string')
          : [],
        explanationStyle: ['step-by-step', 'short-bullets', 'simple-eli5', 'exam-focused'].includes(
          parsed?.personalIntelligence?.explanationStyle
        )
          ? parsed.personalIntelligence.explanationStyle
          : 'step-by-step',
        language: ['en', 'hinglish', 'hi', 'gu'].includes(parsed?.personalIntelligence?.language)
          ? parsed.personalIntelligence.language
          : 'en',
        customNotes: typeof parsed?.personalIntelligence?.customNotes === 'string'
          ? parsed.personalIntelligence.customNotes
          : '',
        importedMemory: typeof parsed?.personalIntelligence?.importedMemory === 'string'
          ? parsed.personalIntelligence.importedMemory
          : '',
      },
      taskSettings: {
        studyReminders: Boolean(parsed?.taskSettings?.studyReminders),
        reminderTime: typeof parsed?.taskSettings?.reminderTime === 'string'
          ? parsed.taskSettings.reminderTime
          : '18:00',
        dailyGoalMinutes:
          typeof parsed?.taskSettings?.dailyGoalMinutes === 'number' &&
          parsed.taskSettings.dailyGoalMinutes >= 10
            ? Math.min(360, parsed.taskSettings.dailyGoalMinutes)
            : 45,
        defaultSocraticMode:
          typeof parsed?.taskSettings?.defaultSocraticMode === 'boolean'
            ? parsed.taskSettings.defaultSocraticMode
            : true,
      },
      browserSettings: {
        enableImageSearchInChat:
          typeof parsed?.browserSettings?.enableImageSearchInChat === 'boolean'
            ? parsed.browserSettings.enableImageSearchInChat
            : true,
        safeSearchLevel: 'strict',
      },
      avatar: {
        type:
          parsed?.avatar?.type === 'emoji' || parsed?.avatar?.type === 'photo'
            ? parsed.avatar.type
            : 'initials',
        emoji: typeof parsed?.avatar?.emoji === 'string' ? parsed.avatar.emoji : undefined,
        photoDataUrl:
          typeof parsed?.avatar?.photoDataUrl === 'string' &&
          parsed.avatar.photoDataUrl.startsWith('data:image/')
            ? parsed.avatar.photoDataUrl
            : undefined,
      },
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(next: VidyAISettings): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
}

export function resolveEffectiveTheme(theme: ThemeMode): 'light' | 'dark' {
  if (theme === 'dark') return 'dark';
  if (theme === 'light') return 'light';
  if (typeof window !== 'undefined' && window.matchMedia) {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return 'light';
}

export function applyThemeToDocument(theme: ThemeMode): void {
  if (typeof document === 'undefined') return;
  const effective = resolveEffectiveTheme(theme);
  const root = document.documentElement;
  if (effective === 'dark') {
    root.classList.add('dark');
    root.setAttribute('data-theme', 'dark');
  } else {
    root.classList.remove('dark');
    root.setAttribute('data-theme', 'light');
  }
}
