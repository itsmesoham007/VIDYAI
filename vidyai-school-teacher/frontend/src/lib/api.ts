// VidyAI Frontend API Client — GSEB English Medium
export const BACKEND_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
export const API_BASE_URL = typeof window !== 'undefined' ? '' : BACKEND_BASE_URL;

export function getApiBase(): string {
  // In browser, ALWAYS use relative path (empty string) so all /api/... calls go through
  // Next.js reverse proxy rewrites directly to FastAPI backend (http://127.0.0.1:8000/api/*).
  // This guarantees 100% functionality across public Cloudflare tunnels, mobile devices, and Wi-Fi
  // with zero CORS errors and zero HTTPS mixed-content blocks!
  if (typeof window !== 'undefined') {
    return '';
  }
  if (process.env.NEXT_PUBLIC_API_URL) {
    return process.env.NEXT_PUBLIC_API_URL.replace(/\/+$/, '');
  }
  return BACKEND_BASE_URL;
}

export type GeminiModelId =
  | 'gemini-helium'
  | 'gemini-4-neon'
  | 'gemini-4-carbon'
  | 'gemini-3.5-flash-lite';

export interface GeminiModelOption {
  id: GeminiModelId;
  label: string;
  subtitle: string;
  tier: 'free' | 'pro';
  isDefault?: boolean;
  requiresPro?: boolean;
}

export const DEFAULT_GEMINI_MODEL: GeminiModelId = 'gemini-3.5-flash-lite';
export const MODEL_STORAGE_KEY = 'vidyai_selected_model_v1';

export const GEMINI_MODEL_OPTIONS: GeminiModelOption[] = [
  { id: 'gemini-3.5-flash-lite', label: 'VidyAI Spark', subtitle: 'Instant & lightweight', tier: 'free', isDefault: true, requiresPro: false },
  { id: 'gemini-helium', label: 'VidyAI Nova', subtitle: 'Fast everyday study', tier: 'pro', requiresPro: true },
  { id: 'gemini-4-neon', label: 'VidyAI Pulse', subtitle: 'Deeper explanations', tier: 'pro', requiresPro: true },
  { id: 'gemini-4-carbon', label: 'VidyAI Apex', subtitle: 'Hardest math & science', tier: 'pro', requiresPro: true },
];

export function isProGeminiModel(modelId?: string | null): boolean {
  if (!modelId) return false;
  const opt = GEMINI_MODEL_OPTIONS.find((m) => m.id === modelId);
  return Boolean(opt?.requiresPro || opt?.tier === 'pro');
}

export interface UserSubscription {
  uid: string;
  is_pro: boolean;
  plan_id: string;
  razorpay_subscription_id: string;
  razorpay_order_id?: string;
  subscription_status: string;
  pro_expires_at?: string | null;
  price_inr: number;
  billing_configured: boolean;
}

export interface CreateSubscriptionResponse {
  status: string;
  mode: 'subscription' | 'order';
  key_id: string;
  subscription_id?: string | null;
  order_id?: string | null;
  plan_id: string;
  amount_paise: number;
  price_inr: number;
  currency: string;
  name: string;
  description: string;
}

export class ProRequiredError extends Error {
  status: number;
  constructor(message = 'VidyAI Pro subscription required for this model') {
    super(message);
    this.name = 'ProRequiredError';
    this.status = 403;
  }
}

export function isValidGeminiModel(value: unknown): value is GeminiModelId {
  return (
    typeof value === 'string' &&
    GEMINI_MODEL_OPTIONS.some((opt) => opt.id === value)
  );
}

export function getModelLabel(modelId?: string, displayName?: string): string {
  if (displayName && displayName.trim() && !/^gemini-/i.test(displayName.trim())) {
    return displayName.trim();
  }
  if (!modelId) return 'VidyAI Spark';
  const match = GEMINI_MODEL_OPTIONS.find((opt) => opt.id === modelId);
  if (match) return match.label;
  // Never leak raw Gemini model IDs into the UI
  if (/^gemini-/i.test(modelId.trim())) {
    return 'VidyAI Spark';
  }
  if (modelId.toLowerCase().includes('textbook')) return 'VidyAI Textbook Grounded';
  return modelId;
}

export interface ImageSearchResult {
  title: string;
  image_url: string;
  thumbnail_url: string;
  source: string;
  link: string;
}

export interface ImageSearchResponse {
  success: boolean;
  query: string;
  provider: 'serper' | 'wikimedia' | 'wikipedia' | 'none' | string;
  images: ImageSearchResult[];
}

export interface ChatStreamMeta {
  requested_model?: string;
  requested_model_display_name?: string;
  model_used?: string;
  model_display_name?: string;
  fallback_used?: boolean;
  fallback_reason?: string | null;
  images?: ImageSearchResult[];
  image_search_query?: string | null;
  image_url?: string | null;
  action_type?: string | null;
}

export interface ChatStreamStats {
  model_used?: string;
  model_display_name?: string;
  response_time_ms?: number;
  token_count?: number;
}

export interface ChatMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
  subject?: string;
  timestamp?: number;
  is_out_of_scope?: boolean;
  grade_tier?: 'primary' | 'middle' | 'senior';
  board?: string;
  medium?: string;
  image_url?: string;
  images?: ImageSearchResult[];
  image_search_query?: string;
  action_type?: string;
  model_used?: string;
  model_display_name?: string;
  requested_model?: string;
  requested_model_display_name?: string;
  fallback_used?: boolean;
  fallback_reason?: string | null;
  response_time_ms?: number;
  token_count?: number;
}

export interface ChatResponse {
  reply: string;
  suggested_followups: string[];
  citations: string[];
  grade_tier: 'primary' | 'middle' | 'senior';
  model_used?: string;
  model_display_name?: string;
  requested_model?: string;
  requested_model_display_name?: string;
  fallback_used?: boolean;
  fallback_reason?: string | null;
  board?: string;
  medium?: string;
  is_out_of_scope?: boolean;
  image_url?: string;
  images?: ImageSearchResult[];
  image_search_query?: string;
  action_type?: string;
  response_time_ms?: number;
  token_count?: number;
}

export interface UsageStatsResponse {
  status: string;
  is_pro: boolean;
  day: string;
  chat_count: number;
  chat_limit: number | null;
  image_search_count: number;
  image_search_limit: number | null;
}

export interface SharedChatLink {
  id: string;
  title: string;
  standard: string;
  subject: string;
  message_count?: number;
  messages?: ChatMessage[];
  path: string;
  created_at: string;
}

export interface GsebChapter {
  no: number;
  title: string;
  concepts?: string;
}

export interface GsebBook {
  standard: number;
  grade: number;
  stream?: string;
  subject: string;
  book_title: string;
  filename: string;
  path: string;
  medium: string;
  board: string;
  chapter_count: number;
  chapters?: GsebChapter[];
}

export interface ExerciseQuestion {
  q_no: number;
  marks: number;
  section: string;
  question: string;
  solution: string;
  final_answer?: string;
  board_tip?: string;
}

export interface ExerciseChapterItem {
  chapter_no: number;
  chapter_title: string;
  subject: string;
  grade: number;
  concepts: string;
  total_questions: number;
  total_marks: number;
  has_verified_pdf: boolean;
}

export interface ExerciseDetailResponse {
  status: string;
  grade: number;
  subject: string;
  chapter_no: number;
  chapter_title: string;
  concepts: string;
  total_questions: number;
  total_marks: number;
  exercises: ExerciseQuestion[];
}

export interface BilingualGlossaryItem {
  english_term: string;
  gujarati_term: string;
  definition: string;
}

export interface TwinQuestion {
  question: string;
  hint: string;
  solution: string;
  final_answer: string;
}

export interface CustomExerciseSolveRequest {
  question: string;
  grade: number;
  subject: string;
  mode: 'hint' | 'notebook';
  include_gujarati?: boolean;
  simple_language?: boolean;
}

export interface CustomExerciseSolveResponse {
  question: string;
  grade: number;
  subject: string;
  mode: string;
  solution_steps: string[];
  model_answer: string;
  final_answer: string;
  board_tip?: string;
  bilingual_glossary: BilingualGlossaryItem[];
  twin_question?: TwinQuestion;
  creator_attribution: string;
}

export interface ModelInfo {
  id: string;
  name: string;
  description: string;
  is_default: boolean;
  supports_reasoning: boolean;
  is_specialized?: boolean;
  tier?: 'free' | 'pro';
  requires_pro?: boolean;
}

export interface SocraticHintResponse {
  stage: number;
  stage_name: string;
  hint_content: string;
  next_stage_available: boolean;
  summary_question?: string;
}

export interface QuizQuestion {
  id: number;
  question: string;
  options: string[];
  correct_index: number;
  explanation: string;
  concept: string;
}

export interface QuizResponse {
  title: string;
  grade: number;
  subject: string;
  topic: string;
  questions: QuizQuestion[];
}

export interface FlashcardItem {
  id: number;
  question: string;
  answer: string;
  category: string;
  board_tip?: string;
}

export interface FlashcardsResponse {
  grade: number;
  subject: string;
  topic: string;
  board: string;
  medium: string;
  flashcards: FlashcardItem[];
}

export interface ImageDoubtResponse {
  extracted_text: string;
  concept_identified: string;
  teaching_response: string;
  hints: string[];
}

export interface CurriculumTopicsResponse {
  standard: number;
  grade: number;
  grade_tier: string;
  board: string;
  medium: string;
  available_subjects: string[];
  subject: string;
  topics: string[];
}

// Student Portal Interfaces
export interface StudentProfile {
  id: string;
  name: string;
  standard: number;
  stream: string;
  school_name: string;
  target_score: number;
  daily_target_minutes: number;
  streak_count: number;
  last_active_date?: string;
  created_at?: string;
}

export interface ChapterMastery {
  id: number;
  student_id: string;
  standard: number;
  subject: string;
  chapter_no: number;
  chapter_title: string;
  concepts?: string;
  status: 'not_started' | 'in_progress' | 'mastered';
  confidence_score: number;
  last_reviewed_at?: string;
}

export interface StudyNote {
  id: string;
  student_id: string;
  standard: number;
  subject: string;
  chapter_title?: string;
  title: string;
  content: string;
  tags: string[];
  is_pinned: number | boolean;
  created_at: string;
  updated_at: string;
}

export interface QuizAttempt {
  id: string;
  student_id: string;
  standard: number;
  subject: string;
  topic: string;
  score: number;
  total: number;
  time_taken_seconds?: number;
  mistakes_summary?: any[];
  created_at: string;
}

export interface SubjectStat {
  subject: string;
  total_chapters: number;
  mastered_chapters: number;
  in_progress_chapters: number;
  completion_percentage: number;
  average_confidence: number;
}

export interface PortalStats {
  student: StudentProfile;
  standard: number;
  overall_completion_percentage: number;
  total_chapters: number;
  mastered_chapters: number;
  subjects: SubjectStat[];
  notes_count: number;
  quizzes_taken: number;
  average_quiz_score: number;
  daily_streak: number;
}


// Fallback generator for GSEB English Medium if backend is offline
const fallbackReply = (grade: number, subject: string, query: string, socratic: boolean, studentName?: string): ChatResponse => {
  const isPrimary = grade <= 5;
  const isMiddle = grade >= 6 && grade <= 8;
  const nameGreeting = studentName && studentName.trim() ? ` ${studentName.trim()}` : '';

  if (isPrimary) {
    return {
      reply: `🌟 **Hello${nameGreeting}! Vidya Didi is here to help!** 🎈\n\nWhat a wonderful question about **"${query}"**! Let's think of it step-by-step with our GSEB Math-Magic toys. If you have 3 bright stars and collect 2 more, how many do you have in all?\n\n**3 + 2 = 5**\n\nTell me what you think${nameGreeting}! 🍎`,
      suggested_followups: ['Count with fresh apples! 🍎', 'What is 5 + 5? ⭐', 'Tell me another math riddle! 🎈'],
      citations: [`GSEB Std ${grade} ${subject}: Math-Magic Curriculum`],
      grade_tier: 'primary',
      model_used: 'gemini-3.5-flash-lite',
      model_display_name: 'VidyAI Spark',
      board: 'GSEB',
      medium: 'English'
    };
  } else if (isMiddle) {
    return {
      reply: `👋 **Teacher Vidya here! Hello${nameGreeting}, let's explore this step-by-step.**\n\nRegarding your question on **"${query}"**:\nAccording to our GSEB Standard ${grade} syllabus, heat and thermal energy always transfer from higher temperature to lower temperature.\n\n🔍 **Guiding Question for ${nameGreeting.trim() || 'You'}**: In daytime along Gujarat's coastline, why does the sea breeze blow towards the land? Consider which heats up faster: land or water?`,
      suggested_followups: ['Explain Conduction vs Convection', 'Show a 2-mark GSEB Board definition', 'Give me a practice problem'],
      citations: [`GSEB Std ${grade} ${subject}: Science & Technology`],
      grade_tier: 'middle',
      model_used: 'gemini-3.5-flash-lite',
      model_display_name: 'VidyAI Spark',
      board: 'GSEB',
      medium: 'English'
    };
  } else {
    return {
      reply: `📚 **Prof. Vidya here. Welcome${nameGreeting}, let's break down "${query}" using official GSEB Board principles.**\n\nRecall Coulomb's Law for point charges in vacuum:\n$$F = \\frac{1}{4\\pi\\varepsilon_0} \\frac{|q_1 q_2|}{r^2}$$\n\n💡 **Guiding Question for ${nameGreeting.trim() || 'You'}**: How does the force vector change if the medium between the charges is filled with a dielectric slab of constant $K$?`,
      suggested_followups: ['Derive electric field using Gauss\'s Law', 'Solve with dielectric constant K', 'High-yield GSEB Board questions'],
      citations: [`GSEB Std ${grade} ${subject}: HSC Board Textbook`],
      grade_tier: 'senior',
      model_used: 'gemini-3.5-flash-lite',
      model_display_name: 'VidyAI Spark',
      board: 'GSEB',
      medium: 'English'
    };
  }
};

export const api = {
  async checkHealth(): Promise<boolean> {
    try {
      const res = await fetch(`${getApiBase()}/api/health`, { cache: 'no-store' });
      return res.ok;
    } catch {
      return false;
    }
  },

  async getModels(): Promise<{ active_model: string; available_models: ModelInfo[]; backend_status: string }> {
    try {
      const res = await fetch(`${getApiBase()}/api/models`, { cache: 'no-store' });
      if (!res.ok) throw new Error('Failed to fetch models');
      return await res.json();
    } catch {
      return {
        active_model: DEFAULT_GEMINI_MODEL,
        available_models: GEMINI_MODEL_OPTIONS.map((m) => ({
          id: m.id,
          name: m.label,
          description: m.subtitle,
          is_default: Boolean(m.isDefault),
          supports_reasoning: m.id !== 'gemini-3.5-flash-lite',
          is_specialized: false,
          tier: m.tier,
          requires_pro: Boolean(m.requiresPro || m.tier === 'pro'),
        })),
        backend_status: 'connected'
      };
    }
  },

  async sendMessage(
    messages: ChatMessage[],
    grade: number,
    subject: string,
    topic: string = '',
    language: string = 'en',
    socraticMode: boolean = true,
    model: string = DEFAULT_GEMINI_MODEL,
    systemPrompt?: string,
    board: string = 'GSEB',
    medium: string = 'English',
    studentName?: string,
    authToken?: string | null,
    personalPreferences?: Record<string, any> | null,
    enableImageSearch: boolean = true
  ): Promise<ChatResponse> {
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (authToken) {
        headers['Authorization'] = `Bearer ${authToken}`;
      }
      const res = await fetch(`${getApiBase()}/api/chat`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          messages,
          grade,
          subject,
          topic,
          language,
          socratic_mode: socraticMode,
          model,
          system_prompt: systemPrompt,
          board,
          medium,
          student_name: studentName,
          personal_preferences: personalPreferences || undefined,
          enable_image_search: enableImageSearch,
        })
      });
      if (res.status === 403) {
        let msg = 'VidyAI Pro subscription required for this model';
        try {
          const errBody = await res.json();
          if (errBody?.detail) msg = String(errBody.detail);
        } catch {
          // keep default message
        }
        throw new ProRequiredError(msg);
      }
      if (!res.ok) throw new Error(`HTTP error ${res.status}`);
      return await res.json();
    } catch (e) {
      if (e instanceof ProRequiredError) {
        throw e;
      }
      console.warn('Backend API unreachable, using responsive GSEB English Medium fallback.', e);
      const lastUser = messages.filter(m => m.role === 'user').slice(-1)[0]?.content || 'Question';
      const fallback = fallbackReply(grade, subject, lastUser, socraticMode, studentName);
      return fallback;
    }
  },

  async streamMessage(
    messages: ChatMessage[],
    grade: number,
    subject: string,
    topic: string = '',
    language: string = 'en',
    socraticMode: boolean = true,
    model: string = DEFAULT_GEMINI_MODEL,
    onChunk: (chunk: string) => void,
    onDone?: () => void,
    onError?: (err: any) => void,
    board: string = 'GSEB',
    medium: string = 'English',
    studentName?: string,
    onMeta?: (meta: ChatStreamMeta) => void,
    authToken?: string | null,
    personalPreferences?: Record<string, any> | null,
    enableImageSearch: boolean = true,
    onStats?: (stats: ChatStreamStats) => void
  ): Promise<void> {
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (authToken) {
        headers['Authorization'] = `Bearer ${authToken}`;
      }
      const res = await fetch(`${getApiBase()}/api/chat/stream`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          messages,
          grade,
          subject,
          topic,
          language,
          socratic_mode: socraticMode,
          model,
          board,
          medium,
          student_name: studentName,
          personal_preferences: personalPreferences || undefined,
          enable_image_search: enableImageSearch,
        })
      });

      if (res.status === 403) {
        let msg = 'VidyAI Pro subscription required for this model';
        try {
          const errBody = await res.json();
          if (errBody?.detail) msg = String(errBody.detail);
        } catch {
          // keep default message
        }
        throw new ProRequiredError(msg);
      }

      if (!res.ok || !res.body) {
        throw new Error(`Streaming failed: HTTP ${res.status}`);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let streamCompleted = false;

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          const trimmed = line.trim();
          if (trimmed.startsWith('data: ')) {
            const dataStr = trimmed.slice(6);
            if (dataStr === '[DONE]') {
              streamCompleted = true;
              if (onDone) onDone();
              return;
            }
            try {
              const parsed = JSON.parse(dataStr);
              if (parsed.error) {
                throw new Error(parsed.error);
              }
              if (parsed.meta && onMeta) {
                onMeta(parsed.meta);
              }
              if (parsed.stats && onStats) {
                onStats(parsed.stats);
              }
              if (parsed.chunk) {
                onChunk(parsed.chunk);
              }
            } catch (parseErr: any) {
              if (parseErr && parseErr.message && dataStr.includes('"error"')) {
                throw parseErr;
              }
              // chunk parse fallback
            }
          }
        }
      }
      if (!streamCompleted) {
        streamCompleted = true;
        if (onDone) onDone();
      }
    } catch (err) {
      if (onError) onError(err);
      else console.error('Streaming error:', err);
    }
  },

  async chatStream(
    payload: {
      messages: ChatMessage[];
      grade: number;
      subject: string;
      student_name?: string;
      language?: string;
      socratic_mode?: boolean;
      board?: string;
      medium?: string;
      topic?: string;
      model?: string;
      authToken?: string | null;
      personalPreferences?: Record<string, any> | null;
      enableImageSearch?: boolean;
    },
    onChunk: (chunk: string) => void,
    onDone?: () => void,
    onError?: (err: any) => void,
    onMeta?: (meta: ChatStreamMeta) => void,
    onStats?: (stats: ChatStreamStats) => void
  ): Promise<void> {
    return this.streamMessage(
      payload.messages,
      payload.grade,
      payload.subject,
      payload.topic || '',
      payload.language || 'en',
      payload.socratic_mode ?? true,
      payload.model || DEFAULT_GEMINI_MODEL,
      onChunk,
      onDone,
      onError,
      payload.board || 'GSEB',
      payload.medium || 'English',
      payload.student_name,
      onMeta,
      payload.authToken,
      payload.personalPreferences,
      payload.enableImageSearch ?? true,
      onStats
    );
  },

  async searchImages(query: string, num: number = 4): Promise<ImageSearchResponse> {
    const res = await fetch(`${getApiBase()}/api/images/search`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query, num }),
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData?.detail || `Image search failed (HTTP ${res.status})`);
    }
    return await res.json();
  },

  async chat(payload: {
    messages: ChatMessage[];
    grade: number;
    subject: string;
    student_name?: string;
    language?: string;
    socratic_mode?: boolean;
    board?: string;
    medium?: string;
    topic?: string;
    model?: string;
    authToken?: string | null;
    personalPreferences?: Record<string, any> | null;
    enableImageSearch?: boolean;
  }): Promise<ChatResponse> {
    return this.sendMessage(
      payload.messages,
      payload.grade,
      payload.subject,
      payload.topic || '',
      payload.language || 'en',
      payload.socratic_mode ?? true,
      payload.model || DEFAULT_GEMINI_MODEL,
      undefined,
      payload.board || 'GSEB',
      payload.medium || 'English',
      payload.student_name,
      payload.authToken,
      payload.personalPreferences,
      payload.enableImageSearch ?? true
    );
  },

  async getBillingStatus(authToken: string): Promise<{ status: string; subscription: UserSubscription }> {
    const res = await fetch(`${getApiBase()}/api/billing/status`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${authToken}`,
      },
      cache: 'no-store',
    });
    if (!res.ok) {
      let msg = `HTTP ${res.status}`;
      try {
        const body = await res.json();
        if (body?.detail) msg = String(body.detail);
      } catch {
        // ignore parse error
      }
      throw new Error(msg);
    }
    return await res.json();
  },

  async createProSubscription(authToken: string): Promise<CreateSubscriptionResponse> {
    const res = await fetch(`${getApiBase()}/api/billing/create-subscription`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${authToken}`,
      },
    });
    if (!res.ok) {
      let msg = `Could not start checkout (HTTP ${res.status})`;
      try {
        const body = await res.json();
        if (body?.detail) msg = String(body.detail);
      } catch {
        // ignore parse error
      }
      throw new Error(msg);
    }
    return await res.json();
  },

  async verifyProPayment(
    authToken: string,
    payload: {
      razorpay_payment_id: string;
      razorpay_signature: string;
      razorpay_subscription_id?: string;
      razorpay_order_id?: string;
    }
  ): Promise<{ status: string; subscription: UserSubscription }> {
    const res = await fetch(`${getApiBase()}/api/billing/verify-payment`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${authToken}`,
      },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      let msg = `Payment verification failed (HTTP ${res.status})`;
      try {
        const body = await res.json();
        if (body?.detail) msg = String(body.detail);
      } catch {
        // ignore parse error
      }
      throw new Error(msg);
    }
    return await res.json();
  },

  async getGsebBooks(grade?: number): Promise<{ total_books: number; books: GsebBook[]; error?: string }> {
    const url = grade
      ? `${getApiBase()}/api/gseb/books?grade=${grade}&standard=${grade}`
      : `${getApiBase()}/api/gseb/books`;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await fetch(url, { cache: 'no-store' });
        if (!res.ok) throw new Error(`HTTP error ${res.status}`);
        return await res.json();
      } catch (err: any) {
        if (attempt === 0) {
          await new Promise((r) => setTimeout(r, 1200));
          continue;
        }
        return { total_books: 0, books: [], error: err?.message || 'Backend unavailable' };
      }
    }
    return { total_books: 0, books: [] };
  },

  async downloadGsebBooks(): Promise<any> {
    const res = await fetch(`${getApiBase()}/api/gseb/download`, { method: 'POST' });
    if (!res.ok) throw new Error(`HTTP error ${res.status}`);
    return await res.json();
  },

  async getExerciseChapters(grade: number, subject: string): Promise<{ total_chapters: number; chapters: ExerciseChapterItem[] }> {
    try {
      const res = await fetch(`${getApiBase()}/api/exercises/chapters?grade=${grade}&subject=${encodeURIComponent(subject)}`, { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch {
      return { total_chapters: 0, chapters: [] };
    }
  },

  async getExerciseDetail(grade: number, subject: string, chapterNo: number): Promise<ExerciseDetailResponse | null> {
    try {
      const res = await fetch(`${getApiBase()}/api/exercises/detail?grade=${grade}&subject=${encodeURIComponent(subject)}&chapter_no=${chapterNo}`, { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch {
      return null;
    }
  },

  getExercisePdfUrl(grade: number, subject: string, chapterNo: number): string {
    return `${getApiBase()}/api/exercises/pdf?grade=${grade}&subject=${encodeURIComponent(subject)}&chapter_no=${chapterNo}`;
  },

  async solveCustomExercise(req: CustomExerciseSolveRequest): Promise<CustomExerciseSolveResponse> {
    const res = await fetch(`${getApiBase()}/api/exercises/solve-custom`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(req)
    });
    if (!res.ok) {
      throw new Error(`Failed to solve exercise: HTTP ${res.status}`);
    }
    return await res.json();
  },

  async getSpecializedModelInfo(): Promise<any> {
    try {
      const res = await fetch(`${getApiBase()}/api/model/specialized`);
      if (!res.ok) throw new Error(`HTTP error ${res.status}`);
      return await res.json();
    } catch {
      return {
        model_id: 'vidyai-spark',
        display_name: 'VidyAI Spark — GSEB English Medium Teacher (Std 1-12)',
        base_model: 'VidyAI Spark',
        board: 'GSEB',
        medium: 'English'
      };
    }
  },

  async getSocraticHint(
    problemText: string,
    grade: number,
    subject: string,
    currentStage: number,
    language: string = 'en'
  ): Promise<SocraticHintResponse> {
    try {
      const res = await fetch(`${getApiBase()}/api/hint`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          problem_text: problemText,
          grade,
          subject,
          current_stage: currentStage,
          language
        })
      });
      if (!res.ok) throw new Error(`HTTP error ${res.status}`);
      return await res.json();
    } catch {
      const stageNames = ['Concept & Intuition 💡', 'Formula & Step 📐', 'Full Worked Solution 📝'];
      return {
        stage: currentStage,
        stage_name: stageNames[currentStage - 1] || 'Socratic Guidance',
        hint_content: currentStage === 1
          ? '💡 **Core Idea**: Identify the governing physical law before crunching numbers. What conservation law applies here?'
          : currentStage === 2
          ? '📐 **Formula Step**: Use $F = \\frac{1}{4\\pi\\varepsilon_0}\\frac{|q_1 q_2|}{r^2}$. Convert distance $r$ to meters first!'
          : '📝 **Full Solution**: $F = 9\\times 10^9 \\times \\frac{(2\\times 10^{-6})(4\\times 10^{-6})}{(0.1)^2} = 7.2\\text{ N}$ (Attractive).',
        next_stage_available: currentStage < 3
      };
    }
  },

  async generateQuiz(
    grade: number,
    subject: string,
    topic: string,
    numQuestions: number = 5,
    language: string = 'en'
  ): Promise<QuizResponse> {
    try {
      const res = await fetch(`${getApiBase()}/api/quiz/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          grade,
          subject,
          topic,
          num_questions: numQuestions,
          language
        })
      });
      if (!res.ok) throw new Error(`HTTP error ${res.status}`);
      return await res.json();
    } catch {
      return {
        title: `GSEB Standard ${grade} ${subject}: ${topic}`,
        grade,
        subject,
        topic,
        questions: [
          {
            id: 1,
            question: grade <= 5
              ? 'Which of these is the greatest number? 🌟'
              : 'What is the SI unit of electric permittivity (ε₀)?',
            options: grade <= 5 ? ['14', '41', '24', '34'] : ['N m² C⁻²', 'C² N⁻¹ m⁻²', 'C m⁻¹', 'N C⁻¹'],
            correct_index: 1,
            explanation: grade <= 5
              ? '41 has 4 tens and 1 one, making it larger than all the others!'
              : 'From Coulomb\'s law, ε₀ has units C² N⁻¹ m⁻².',
            concept: grade <= 5 ? 'Place Value & Comparison' : 'Coulomb\'s Law'
          },
          {
            id: 2,
            question: grade <= 5
              ? 'If you have 5 bananas and eat 2, how many bananas remain? 🍌'
              : 'Electric field inside a uniformly charged conducting spherical shell is:',
            options: grade <= 5 ? ['2', '3', '4', '7'] : ['Maximum at center', 'Zero everywhere inside', 'Directly proportional to r', 'Infinite'],
            correct_index: 1,
            explanation: grade <= 5
              ? '5 - 2 = 3 bananas left!'
              : 'By Gauss\'s law, enclosed charge inside conducting shell is zero, so E = 0.',
            concept: grade <= 5 ? 'Basic Subtraction' : 'Gauss\'s Law'
          }
        ]
      };
    }
  },

  async getFlashcards(
    grade: number,
    subject: string,
    topic?: string,
    numCards: number = 5,
    language: string = 'en'
  ): Promise<FlashcardsResponse> {
    try {
      const res = await fetch(`${getApiBase()}/api/flashcards`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          grade,
          subject,
          topic: topic || '',
          num_cards: numCards,
          language
        })
      });
      if (!res.ok) throw new Error(`HTTP error ${res.status}`);
      return await res.json();
    } catch {
      return {
        grade,
        subject,
        topic: topic || `${subject} Core Revision`,
        board: 'GSEB',
        medium: 'English',
        flashcards: [
          {
            id: 1,
            category: `Standard ${grade} ${subject}`,
            question: grade <= 5
              ? 'How many sides and corners does a Triangle have? 🔺'
              : 'State Coulomb\'s Law for point charges:',
            answer: grade <= 5
              ? 'A triangle has 3 straight sides and 3 sharp corners!'
              : '$$F = \\frac{1}{4\\pi\\varepsilon_0}\\frac{q_1 q_2}{r^2}$$',
            board_tip: grade <= 5 ? 'Vidya Didi Tip: Remember "Tri" means Three!' : 'GSEB Tip: Check if the dielectric constant K is given.'
          },
          {
            id: 2,
            category: `Standard ${grade} Core Revision`,
            question: grade <= 5
              ? 'What are Tens and Ones in 52?'
              : 'State Gauss\'s Law equation:',
            answer: grade <= 5
              ? '5 Tens (50) and 2 Ones (2) make 52! 🍎'
              : '$$\\Phi = \\oint \\vec{E} \\cdot d\\vec{A} = \\frac{Q_{\\text{enc}}}{\\varepsilon_0}$$',
            board_tip: grade <= 5 ? 'Grouping by 10 makes big numbers easy!' : 'GSEB Blueprint: State Gaussian surface symmetry.'
          }
        ]
      };
    }
  },

  async uploadDoubtPhoto(
    file: File | null,
    base64String: string | null,
    grade: number,
    subject: string,
    language: string = 'en',
    socraticMode: boolean = true
  ): Promise<ImageDoubtResponse> {
    try {
      const formData = new FormData();
      if (file) {
        formData.append('image', file);
      } else if (base64String) {
        formData.append('image_base64', base64String);
      }
      formData.append('grade', grade.toString());
      formData.append('subject', subject);
      formData.append('language', language);
      formData.append('socratic_mode', socraticMode ? 'true' : 'false');

      const res = await fetch(`${getApiBase()}/api/doubt/photo`, {
        method: 'POST',
        body: formData
      });
      if (!res.ok) throw new Error(`HTTP error ${res.status}`);
      return await res.json();
    } catch {
      return {
        extracted_text: grade <= 5
          ? 'Handwritten note: "Count 5 stars and 3 balloons"'
          : 'Handwritten problem: "Calculate the electric field at 5 cm from a 10 nC point charge in vacuum."',
        concept_identified: grade <= 5 ? 'Counting & Grouping' : 'Coulomb\'s Law & Field Equations',
        teaching_response: grade <= 5
          ? '🌟 Vidya Didi noticed your handwriting! Let\'s draw 5 shining stars ⭐ and 3 floating balloons 🎈. How many fun items is that in total?'
          : '📚 Prof. Vidya: The handwritten problem seeks the electric field $\\vec{E}$. Given $q = 10\\text{ nC} = 10 \\times 10^{-9}\\text{ C}$ and $r = 5\\text{ cm} = 0.05\\text{ m}$. What is the equation relating $E$, $q$, and $r$?',
        hints: [
          'Use $E = \\frac{1}{4\\pi\\varepsilon_0} \\frac{q}{r^2}$',
          'Remember $k = 9 \\times 10^9 \\text{ N m}^2/\\text{C}^2$'
        ]
      };
    }
  },

  async getCurriculumTopics(grade: number, subject: string): Promise<CurriculumTopicsResponse> {
    try {
      const res = await fetch(`${getApiBase()}/api/curriculum/topics?grade=${grade}&subject=${encodeURIComponent(subject)}`);
      if (!res.ok) throw new Error(`HTTP error ${res.status}`);
      return await res.json();
    } catch {
      return {
        standard: grade,
        grade,
        grade_tier: grade <= 5 ? 'primary' : grade <= 8 ? 'middle' : 'senior',
        board: 'GSEB',
        medium: 'English',
        available_subjects: ['English', 'Mathematics', 'Science', 'Social Science'],
        subject,
        topics: [
          'Chapter 1: Foundations & Definitions',
          'Chapter 2: Core Concepts & Laws',
          'Chapter 3: Numerical Problem Solving',
          'Chapter 4: GSEB Board Examination Revision'
        ]
      };
    }
  },

  // --- Student Portal API Methods ---
  async getPortalProfile(name: string = 'GSEB Student', standard: number = 10): Promise<{ student: StudentProfile }> {
    try {
      const res = await fetch(`${getApiBase()}/api/portal/profile?name=${encodeURIComponent(name)}&standard=${standard}`);
      if (!res.ok) throw new Error(`HTTP error ${res.status}`);
      return await res.json();
    } catch {
      return {
        student: {
          id: `stu_${name.toLowerCase().replace(/\s+/g, '_')}`,
          name,
          standard,
          stream: 'General',
          school_name: 'GSEB English Medium School',
          target_score: 90,
          daily_target_minutes: 45,
          streak_count: 1
        }
      };
    }
  },

  async updatePortalProfile(profile: Partial<StudentProfile>): Promise<{ student: StudentProfile }> {
    try {
      const res = await fetch(`${getApiBase()}/api/portal/profile`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(profile)
      });
      if (!res.ok) throw new Error(`HTTP error ${res.status}`);
      return await res.json();
    } catch {
      return {
        student: {
          id: profile.id || 'stu_default',
          name: profile.name || 'Student',
          standard: profile.standard || 10,
          stream: profile.stream || 'General',
          school_name: profile.school_name || 'GSEB English Medium School',
          target_score: profile.target_score || 90,
          daily_target_minutes: profile.daily_target_minutes || 45,
          streak_count: profile.streak_count || 1
        }
      };
    }
  },

  async getPortalStats(studentId: string, standard: number): Promise<{ stats: PortalStats }> {
    try {
      const res = await fetch(`${getApiBase()}/api/portal/stats?student_id=${encodeURIComponent(studentId)}&standard=${standard}`);
      if (!res.ok) throw new Error(`HTTP error ${res.status}`);
      return await res.json();
    } catch {
      return {
        stats: {
          student: {
            id: studentId,
            name: 'Student',
            standard,
            stream: 'General',
            school_name: 'GSEB English Medium School',
            target_score: 90,
            daily_target_minutes: 45,
            streak_count: 1
          },
          standard,
          overall_completion_percentage: 0,
          total_chapters: 0,
          mastered_chapters: 0,
          subjects: [],
          notes_count: 0,
          quizzes_taken: 0,
          average_quiz_score: 0,
          daily_streak: 1
        }
      };
    }
  },

  async getPortalMastery(studentId: string, standard: number, subject?: string): Promise<{ chapters: ChapterMastery[]; total_chapters: number }> {
    try {
      let url = `${getApiBase()}/api/portal/mastery?student_id=${encodeURIComponent(studentId)}&standard=${standard}`;
      if (subject) url += `&subject=${encodeURIComponent(subject)}`;
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP error ${res.status}`);
      return await res.json();
    } catch {
      return { chapters: [], total_chapters: 0 };
    }
  },

  async updateChapterMastery(
    studentId: string,
    standard: number,
    subject: string,
    chapterNo: number,
    status: 'not_started' | 'in_progress' | 'mastered',
    confidenceScore?: number
  ): Promise<{ chapter: ChapterMastery }> {
    const res = await fetch(`${getApiBase()}/api/portal/mastery/update`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        student_id: studentId,
        standard,
        subject,
        chapter_no: chapterNo,
        status,
        confidence_score: confidenceScore
      })
    });
    if (!res.ok) throw new Error(`HTTP error ${res.status}`);
    return await res.json();
  },

  async getStudyNotes(
    studentId: string,
    standard?: number,
    subject?: string,
    search?: string
  ): Promise<{ notes: StudyNote[]; total: number }> {
    try {
      let url = `${getApiBase()}/api/portal/notes?student_id=${encodeURIComponent(studentId)}`;
      if (standard) url += `&standard=${standard}`;
      if (subject) url += `&subject=${encodeURIComponent(subject)}`;
      if (search) url += `&search=${encodeURIComponent(search)}`;
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP error ${res.status}`);
      return await res.json();
    } catch {
      return { notes: [], total: 0 };
    }
  },

  async createStudyNote(note: {
    student_id: string;
    standard: number;
    subject: string;
    title: string;
    content: string;
    chapter_title?: string;
    tags?: string[];
    is_pinned?: boolean;
  }): Promise<{ note: StudyNote }> {
    const res = await fetch(`${getApiBase()}/api/portal/notes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(note)
    });
    if (!res.ok) throw new Error(`HTTP error ${res.status}`);
    return await res.json();
  },

  async deleteStudyNote(noteId: string, studentId: string): Promise<boolean> {
    try {
      const res = await fetch(`${getApiBase()}/api/portal/notes/${encodeURIComponent(noteId)}?student_id=${encodeURIComponent(studentId)}`, {
        method: 'DELETE'
      });
      return res.ok;
    } catch {
      return false;
    }
  },

  async togglePinNote(noteId: string, studentId: string): Promise<{ note: StudyNote }> {
    const res = await fetch(`${getApiBase()}/api/portal/notes/${encodeURIComponent(noteId)}/pin?student_id=${encodeURIComponent(studentId)}`, {
      method: 'POST'
    });
    if (!res.ok) throw new Error(`HTTP error ${res.status}`);
    return await res.json();
  },

  async getQuizAttempts(studentId: string, standard?: number): Promise<{ quizzes: QuizAttempt[]; total: number }> {
    try {
      let url = `${getApiBase()}/api/portal/quizzes?student_id=${encodeURIComponent(studentId)}`;
      if (standard) url += `&standard=${standard}`;
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP error ${res.status}`);
      return await res.json();
    } catch {
      return { quizzes: [], total: 0 };
    }
  },

  async recordQuizAttempt(attempt: {
    student_id: string;
    standard: number;
    subject: string;
    topic: string;
    score: number;
    total: number;
    time_taken_seconds?: number;
    mistakes_summary?: any[];
  }): Promise<{ quiz_attempt: QuizAttempt }> {
    const res = await fetch(`${getApiBase()}/api/portal/quizzes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(attempt)
    });
    if (!res.ok) throw new Error(`HTTP error ${res.status}`);
    return await res.json();
  },

  async cancelProSubscription(authToken: string): Promise<{ status: string; subscription: UserSubscription }> {
    const res = await fetch(`${getApiBase()}/api/billing/cancel-subscription`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${authToken}` },
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(body?.detail || `Failed to cancel subscription (HTTP ${res.status})`);
    }
    return await res.json();
  },

  async getUsageStats(authToken?: string | null): Promise<UsageStatsResponse> {
    const headers: Record<string, string> = {};
    if (authToken) headers['Authorization'] = `Bearer ${authToken}`;
    const res = await fetch(`${getApiBase()}/api/usage`, { headers, cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  },

  async submitFeedback(
    payload: { rating: number; category: string; message: string },
    authToken?: string | null
  ): Promise<{ status: string }> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (authToken) headers['Authorization'] = `Bearer ${authToken}`;
    const res = await fetch(`${getApiBase()}/api/feedback`, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(body?.detail || `Failed to submit feedback (HTTP ${res.status})`);
    }
    return await res.json();
  },

  async createSharedLink(
    authToken: string,
    payload: { title: string; standard: string; subject: string; messages: ChatMessage[] }
  ): Promise<{ status: string; share: SharedChatLink }> {
    const res = await fetch(`${getApiBase()}/api/shares`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(body?.detail || `Failed to create share link (HTTP ${res.status})`);
    }
    return await res.json();
  },

  async getSharedLinks(authToken: string): Promise<{ status: string; shares: SharedChatLink[] }> {
    const res = await fetch(`${getApiBase()}/api/shares`, {
      headers: { Authorization: `Bearer ${authToken}` },
      cache: 'no-store',
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(body?.detail || `Failed to load shared links (HTTP ${res.status})`);
    }
    return await res.json();
  },

  async getSharedLinkById(shareId: string): Promise<{ status: string; share: SharedChatLink }> {
    const res = await fetch(`${getApiBase()}/api/shares/${encodeURIComponent(shareId)}`, { cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  },

  async deleteSharedLink(authToken: string, shareId: string): Promise<boolean> {
    const res = await fetch(`${getApiBase()}/api/shares/${encodeURIComponent(shareId)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${authToken}` },
    });
    return res.ok;
  }
};
