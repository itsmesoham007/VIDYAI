'use client';

import React, { useState, useEffect, useRef } from 'react';
import { 
  Send, 
  Sparkles, 
  Bot, 
  User, 
  Copy, 
  Check, 
  Volume2, 
  VolumeX, 
  Paperclip, 
  PenTool, 
  ArrowUp,
  Bookmark,
  Info,
  Search
} from 'lucide-react';
import {
  ChatMessage,
  ChatStreamMeta,
  ChatStreamStats,
  api,
  GeminiModelId,
  DEFAULT_GEMINI_MODEL,
  MODEL_STORAGE_KEY,
  isValidGeminiModel,
  isProGeminiModel,
  ProRequiredError,
  getModelLabel
} from '@/lib/api';
import { AvatarSettings, PersonalIntelligenceSettings } from '@/lib/settings';
import { getFirebaseIdToken } from '@/lib/firebase';
import { ModelSelector } from '@/components/ModelSelector';
import { ChatImageGrid } from '@/components/ChatImageGrid';
import { ChatSession } from '@/lib/chatHistory';
import { GsebBooksModal } from '@/components/GsebBooksModal';
import { FormulaDrawer } from '@/components/FormulaDrawer';
import { MarkdownWithMath } from '@/lib/renderMarkdown';
import { 
  cleanMathForSpeech, 
  speakNaturalText, 
  stopSpeech 
} from '@/lib/speech';
import { VidyAILogo } from '@/components/VidyAILogo';
import { getCanonicalSubjectsForGrade, resolveCanonicalSubject } from '@/lib/subjects';

interface ChatWrapperProps {
  initialGrade?: number;
  initialSubject?: string;
  initialLanguage?: string;
  initialSocratic?: boolean;
  initialPrompt?: string;
  studentName?: string;
  activeSession?: ChatSession | null;
  onSaveMessage?: (role: 'user' | 'assistant', content: string, extra?: Partial<ChatMessage>) => void;
  onNewSession?: (targetSubject?: string, targetGrade?: number) => void;
  onGradeChange?: (grade: number) => void;
  onSubjectChange?: (subject: string) => void;
  onOpenDoubtUpload?: () => void;
  onOpenQuiz?: () => void;
  onOpenWhiteboard?: () => void;
  onOpenFlashcards?: () => void;
  onOpenBooks?: () => void;
  onOpenHintBar?: () => void;
  onOpenImageSearch?: () => void;
  onOpenGradeModal?: () => void;
  onSaveNote?: (title: string, content: string, subject: string) => void;
  isFormulaDrawerOpen?: boolean;
  onToggleFormulaDrawer?: (open: boolean) => void;
  isPro?: boolean;
  onOpenUpgrade?: (lockedModelName?: string) => void;
  personalPreferences?: PersonalIntelligenceSettings;
  enableImageSearch?: boolean;
  developerMode?: boolean;
  avatar?: AvatarSettings;
  focusInputSignal?: number;
}

export const ChatWrapper: React.FC<ChatWrapperProps> = ({
  initialGrade = 10,
  initialSubject = 'Social Science',
  initialLanguage = 'en',
  initialSocratic = true,
  initialPrompt,
  studentName = '',
  activeSession,
  onSaveMessage,
  onNewSession,
  onGradeChange,
  onSubjectChange,
  onOpenDoubtUpload,
  onOpenQuiz,
  onOpenWhiteboard,
  onOpenFlashcards,
  onOpenBooks,
  onOpenHintBar,
  onOpenImageSearch,
  onOpenGradeModal,
  onSaveNote,
  isFormulaDrawerOpen: controlledFormulaDrawerOpen,
  onToggleFormulaDrawer,
  isPro = false,
  onOpenUpgrade,
  personalPreferences,
  enableImageSearch = true,
  developerMode = false,
  avatar,
  focusInputSignal = 0
}) => {
  // Session Configuration
  const [grade, setGrade] = useState<number>(initialGrade);
  const [consultingGrade, setConsultingGrade] = useState<number>(initialGrade);
  const [subject, setSubject] = useState<string>(initialSubject);
  const [language, setLanguage] = useState<string>(initialLanguage);
  const [socraticMode, setSocraticMode] = useState<boolean>(initialSocratic);
  const [useStreaming, setUseStreaming] = useState<boolean>(true);
  const [selectedModel, setSelectedModel] = useState<GeminiModelId>(DEFAULT_GEMINI_MODEL);
  const [streamingMeta, setStreamingMeta] = useState<ChatStreamMeta | null>(null);
  const [isGsebModalOpen, setIsGsebModalOpen] = useState<boolean>(false);
  const [internalFormulaDrawerOpen, setInternalFormulaDrawerOpen] = useState<boolean>(false);
  const effectiveFormulaDrawerOpen =
    controlledFormulaDrawerOpen !== undefined ? controlledFormulaDrawerOpen : internalFormulaDrawerOpen;
  const setFormulaDrawerOpen = (open: boolean) => {
    if (onToggleFormulaDrawer) {
      onToggleFormulaDrawer(open);
    } else {
      setInternalFormulaDrawerOpen(open);
    }
  };

  // Chat State
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [streamingText, setStreamingText] = useState<string>('');
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const [savedNoteIndex, setSavedNoteIndex] = useState<number | null>(null);
  const [followups, setFollowups] = useState<string[]>([]);
  const [citations, setCitations] = useState<string[]>([]);
  const [backendStatus, setBackendStatus] = useState<'checking' | 'connected' | 'offline'>('checking');
  
  // Audio Playback State
  const [speakingIndex, setSpeakingIndex] = useState<number | null>(null);
  const [autoVoice, setAutoVoice] = useState<boolean>(false);

  const chatContainerRef = useRef<HTMLDivElement>(null);
  const isAutoScrollEnabled = useRef<boolean>(true);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const abortControllerRef = useRef<boolean>(false);
  const streamMetaRef = useRef<ChatStreamMeta | null>(null);
  const streamStatsRef = useRef<ChatStreamStats | null>(null);

  useEffect(() => {
    if (focusInputSignal > 0) {
      textareaRef.current?.focus();
    }
  }, [focusInputSignal]);

  // Restore saved VidyAI model from localStorage after mount; reset invalid or locked values to VidyAI Spark
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(MODEL_STORAGE_KEY);
      if (isValidGeminiModel(saved)) {
        if (!isPro && isProGeminiModel(saved)) {
          setSelectedModel(DEFAULT_GEMINI_MODEL);
          window.localStorage.setItem(MODEL_STORAGE_KEY, DEFAULT_GEMINI_MODEL);
        } else {
          setSelectedModel(saved);
        }
      } else {
        setSelectedModel(DEFAULT_GEMINI_MODEL);
        window.localStorage.setItem(MODEL_STORAGE_KEY, DEFAULT_GEMINI_MODEL);
      }
    } catch {
      setSelectedModel(DEFAULT_GEMINI_MODEL);
    }
  }, [isPro]);

  const handleModelChange = (nextModel: GeminiModelId) => {
    if (!isPro && isProGeminiModel(nextModel)) {
      onOpenUpgrade?.(getModelLabel(nextModel));
      return;
    }
    setSelectedModel(nextModel);
    try {
      window.localStorage.setItem(MODEL_STORAGE_KEY, nextModel);
    } catch {
      // ignore storage errors
    }
  };

  // Synchronize with prop updates
  useEffect(() => {
    setSocraticMode(initialSocratic);
  }, [initialSocratic]);

  useEffect(() => {
    if (initialGrade !== undefined && initialGrade !== grade) {
      setGrade(initialGrade);
      setConsultingGrade(initialGrade);
    }
  }, [initialGrade]);

  useEffect(() => {
    if (initialSubject !== undefined) {
      const resolved = resolveCanonicalSubject(grade, initialSubject);
      if (resolved !== subject) {
        setSubject(resolved);
      }
    }
  }, [initialSubject, grade]);

  useEffect(() => {
    if (initialPrompt) {
      setInputText(initialPrompt);
      if (textareaRef.current) {
        textareaRef.current.style.height = 'auto';
        textareaRef.current.focus();
      }
    }
  }, [initialPrompt]);

  // Synchronize messages when activeSession changes
  useEffect(() => {
    if (activeSession) {
      setMessages([...(activeSession.messages || [])]);
      setStreamingText('');
      setFollowups([]);
      setCitations([]);
      stopSpeech();
      setSpeakingIndex(null);

      let targetGrade = grade;
      if (activeSession.standard) {
        const match = activeSession.standard.match(/\d+/);
        if (match) {
          const parsed = parseInt(match[0], 10);
          if (parsed >= 1 && parsed <= 12) {
            targetGrade = parsed;
            if (parsed !== grade) {
              setGrade(parsed);
            }
          }
        }
      }
      if (activeSession.subject) {
        const resolved = resolveCanonicalSubject(targetGrade, activeSession.subject);
        if (resolved !== subject) {
          setSubject(resolved);
        }
      }
    } else {
      setMessages([]);
      setStreamingText('');
    }
  }, [activeSession?.id]);

  // Sync messages when an external tool (e.g. AI Image Creator modal) appends to the active chat
  useEffect(() => {
    if (activeSession && !isLoading) {
      const nextMsgs = activeSession.messages || [];
      setMessages((prev) => (nextMsgs.length > prev.length ? [...nextMsgs] : prev));
    }
  }, [activeSession?.messages?.length, activeSession, isLoading]);


  // Adjust subject when standard changes
  useEffect(() => {
    const validSubjects = getCanonicalSubjectsForGrade(grade);
    if (!validSubjects.includes(subject)) {
      const nextSubj = resolveCanonicalSubject(grade, subject);
      setSubject(nextSubj);
      onSubjectChange?.(nextSubj);
    }
  }, [grade]);

  const handleGradeChange = (newGrade: number) => {
    setGrade(newGrade);
    onGradeChange?.(newGrade);
    const validSubjs = getCanonicalSubjectsForGrade(newGrade);
    if (!validSubjs.includes(subject)) {
      const nextSubj = resolveCanonicalSubject(newGrade, subject);
      setSubject(nextSubj);
      onSubjectChange?.(nextSubj);
    }
  };

  const handleSubjectChange = (newSubj: string) => {
    if (newSubj === subject) return;
    setSubject(newSubj);
    onSubjectChange?.(newSubj);
    // Isolate conversation history when switching subjects during an active chat
    if (messages.length > 0) {
      stopSpeech();
      setSpeakingIndex(null);
      setMessages([]);
      setStreamingText('');
      setFollowups([]);
      setCitations([]);
      onNewSession?.(newSubj, grade);
    }
  };

  // Check backend health on mount
  useEffect(() => {
    api.checkHealth()
      .then(isHealthy => {
        setBackendStatus(isHealthy ? 'connected' : 'offline');
      })
      .catch(() => setBackendStatus('offline'));
  }, []);

  // Stop ongoing speech on component unmount
  useEffect(() => {
    return () => {
      stopSpeech();
    };
  }, []);

  // Text to speech playback
  const handleSpeakMessage = (text: string, index: number) => {
    if (speakingIndex === index) {
      stopSpeech();
      setSpeakingIndex(null);
      return;
    }

    stopSpeech();
    setSpeakingIndex(index);
    const cleanText = cleanMathForSpeech(text);
    speakNaturalText(cleanText, {
      language: 'en',
      rate: 0.95,
      pitch: 1.0,
      onEnd: () => setSpeakingIndex(null),
      onError: () => setSpeakingIndex(null)
    });
  };

  // Track user scroll position: if student scrolls up, pause auto-scroll so we don't yank their view
  const handleContainerScroll = () => {
    if (!chatContainerRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = chatContainerRef.current;
    // Auto-scroll stays active if within 120px of bottom
    isAutoScrollEnabled.current = scrollHeight - (scrollTop + clientHeight) < 120;
  };

  // Container-local auto-scroll: strictly scrolls the internal messages div without moving window or parent layout
  useEffect(() => {
    if (chatContainerRef.current && isAutoScrollEnabled.current) {
      chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
    }
  }, [messages, streamingText, isLoading]);

  // Auto-resize textarea
  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInputText(e.target.value);
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 180)}px`;
    }
  };

  // Handle Enter to send (Shift+Enter for newline)
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleSend = async (overrideText?: string) => {
    const textToSend = (overrideText || inputText).trim();
    if (!textToSend || isLoading) return;

    // Auto-detect if query mentions a specific Standard (e.g. Standard 2, Std 7, Class 10)
    let activeGrade = grade;
    const stdMatch = textToSend.match(/\b(?:standard|std|class)\s*(\d{1,2})\b/i);
    if (stdMatch) {
      const parsedG = parseInt(stdMatch[1], 10);
      if (parsedG >= 1 && parsedG <= 12) {
        activeGrade = parsedG;
        setGrade(parsedG);
        setConsultingGrade(parsedG);
        onGradeChange?.(parsedG);
      }
    } else {
      setConsultingGrade(grade);
    }

    // Strictly preserve the user's selected Subject unless they write an explicit switch command
    const subjectsForActive = getCanonicalSubjectsForGrade(activeGrade);
    let activeSubject = resolveCanonicalSubject(activeGrade, subject);
    const explicitSwitch = textToSend.match(/^\s*(?:please\s+)?(?:switch|change)(?:\s+(?:the\s+)?subject)?\s+to\s+([a-z0-9\s&()]+)/i);
    if (explicitSwitch) {
      const requested = explicitSwitch[1].trim().toLowerCase();
      const targetMatch = subjectsForActive.find(
        (s) => s.toLowerCase() === requested || s.toLowerCase().includes(requested)
      );
      if (targetMatch && targetMatch !== activeSubject) {
        activeSubject = targetMatch;
        setSubject(targetMatch);
        onSubjectChange?.(targetMatch);
      }
    } else if (!subjectsForActive.includes(activeSubject)) {
      activeSubject = subjectsForActive[0];
      setSubject(activeSubject);
      onSubjectChange?.(activeSubject);
    }

    const userMsg: ChatMessage = { role: 'user', content: textToSend, subject: activeSubject };
    const nextHistory = [...messages, userMsg];
    const apiMessages = nextHistory.filter((m) => !m.subject || m.subject === activeSubject);
    setMessages(nextHistory);
    onSaveMessage?.('user', textToSend, { subject: activeSubject });
    setInputText('');
    if (textareaRef.current) textareaRef.current.style.height = 'auto';
    setIsLoading(true);
    setStreamingText('');
    setFollowups([]);
    setCitations([]);
    setStreamingMeta(null);
    streamMetaRef.current = null;
    abortControllerRef.current = false;
    isAutoScrollEnabled.current = true;
    setTimeout(() => {
      if (chatContainerRef.current) {
        chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
      }
    }, 10);

    const authToken = await getFirebaseIdToken();
    const requestModel: GeminiModelId = selectedModel;

    if (useStreaming) {
      let accumulated = '';
      await api.chatStream(
        {
          messages: apiMessages,
          grade: activeGrade,
          subject: activeSubject,
          student_name: studentName,
          language: personalPreferences?.language || language,
          socratic_mode: socraticMode,
          model: requestModel,
          authToken,
          board: 'GSEB',
          medium: 'English',
          personalPreferences: personalPreferences || null,
          enableImageSearch,
        },
        (chunk: string) => {
          if (abortControllerRef.current) return;
          accumulated += chunk;
          setStreamingText(accumulated);
        },
        () => {
          const meta = streamMetaRef.current;
          const stats = streamStatsRef.current;
          setIsLoading(false);
          const metaImages = meta?.images && meta.images.length > 0 ? meta.images : undefined;
          const imgMatch = accumulated.match(/!\[([^\]]*)\]\((https?:\/\/[^\s)]+)\)/);
          const assistantMsg: ChatMessage = {
            role: 'assistant',
            content: accumulated,
            image_url: meta?.image_url || (metaImages ? metaImages[0].image_url : (imgMatch ? imgMatch[2] : undefined)),
            images: metaImages,
            image_search_query: meta?.image_search_query || undefined,
            action_type: meta?.action_type || (metaImages ? 'image_search' : undefined),
            model_used: stats?.model_used || meta?.model_used || requestModel,
            model_display_name: getModelLabel(stats?.model_used || meta?.model_used || requestModel, stats?.model_display_name || meta?.model_display_name),
            requested_model: meta?.requested_model || requestModel,
            requested_model_display_name: getModelLabel(meta?.requested_model || requestModel, meta?.requested_model_display_name),
            fallback_used: Boolean(meta?.fallback_used),
            fallback_reason: meta?.fallback_reason || undefined,
            response_time_ms: stats?.response_time_ms,
            token_count: stats?.token_count,
          };
          setMessages(prev => {
            const last = prev[prev.length - 1];
            if (last && last.role === 'assistant' && last.content === accumulated) {
              return prev;
            }
            return [...prev, assistantMsg];
          });
          setStreamingText('');
          setStreamingMeta(null);
          streamMetaRef.current = null;
          streamStatsRef.current = null;
          onSaveMessage?.('assistant', accumulated, {
            subject: activeSubject,
            image_url: assistantMsg.image_url,
            images: assistantMsg.images,
            image_search_query: assistantMsg.image_search_query,
            action_type: assistantMsg.action_type,
            model_used: assistantMsg.model_used,
            model_display_name: assistantMsg.model_display_name,
            requested_model: assistantMsg.requested_model,
            requested_model_display_name: assistantMsg.requested_model_display_name,
            fallback_used: assistantMsg.fallback_used,
            fallback_reason: assistantMsg.fallback_reason,
            response_time_ms: assistantMsg.response_time_ms,
            token_count: assistantMsg.token_count,
          });

          // Auto voice playback if turned on
          if (autoVoice && accumulated) {
            handleSpeakMessage(accumulated, nextHistory.length);
          }
        },
        async (error: any) => {
          if (error instanceof ProRequiredError) {
            setIsLoading(false);
            setStreamingText('');
            setStreamingMeta(null);
            streamMetaRef.current = null;
            setSelectedModel(DEFAULT_GEMINI_MODEL);
            try {
              window.localStorage.setItem(MODEL_STORAGE_KEY, DEFAULT_GEMINI_MODEL);
            } catch {
              // ignore
            }
            setMessages(prev => [
              ...prev,
              {
                role: 'assistant',
                content: `🔒 **${error.message}** — Please upgrade to **VidyAI Pro** to use ${getModelLabel(requestModel)}. I switched your selector back to **VidyAI Spark**.`
              }
            ]);
            onOpenUpgrade?.(getModelLabel(requestModel));
            return;
          }

          console.warn('Stream failed or completed, falling back to standard chat:', error);
          try {
            const data = await api.chat({
              messages: apiMessages,
              grade: activeGrade,
              subject: activeSubject,
              student_name: studentName,
              language: personalPreferences?.language || language,
              socratic_mode: socraticMode,
              model: requestModel,
              authToken,
              board: 'GSEB',
              medium: 'English',
              personalPreferences: personalPreferences || null,
              enableImageSearch,
            });
            const assistantMsg: ChatMessage = {
              role: 'assistant',
              content: data.reply,
              grade_tier: data.grade_tier,
              is_out_of_scope: data.is_out_of_scope,
              image_url: data.image_url,
              images: data.images && data.images.length > 0 ? data.images : undefined,
              image_search_query: data.image_search_query,
              action_type: data.action_type,
              model_used: data.model_used || requestModel,
              model_display_name: getModelLabel(data.model_used || requestModel, data.model_display_name),
              requested_model: data.requested_model || requestModel,
              requested_model_display_name: getModelLabel(data.requested_model || requestModel, data.requested_model_display_name),
              fallback_used: Boolean(data.fallback_used),
              fallback_reason: data.fallback_reason || undefined,
              response_time_ms: data.response_time_ms,
              token_count: data.token_count,
            };
            setMessages(prev => [...prev, assistantMsg]);
            setFollowups(data.suggested_followups || []);
            setCitations(data.citations || []);
            setIsLoading(false);
            setStreamingText('');
            setStreamingMeta(null);
            streamMetaRef.current = null;
            onSaveMessage?.('assistant', data.reply, {
              grade_tier: data.grade_tier,
              is_out_of_scope: data.is_out_of_scope,
              image_url: data.image_url,
              images: assistantMsg.images,
              image_search_query: assistantMsg.image_search_query,
              action_type: data.action_type,
              model_used: assistantMsg.model_used,
              model_display_name: assistantMsg.model_display_name,
              requested_model: assistantMsg.requested_model,
              requested_model_display_name: assistantMsg.requested_model_display_name,
              fallback_used: assistantMsg.fallback_used,
              fallback_reason: assistantMsg.fallback_reason
            });

            if (autoVoice && data.reply) {
              handleSpeakMessage(data.reply, nextHistory.length);
            }
          } catch (fallbackError: any) {
            if (fallbackError instanceof ProRequiredError) {
              setSelectedModel(DEFAULT_GEMINI_MODEL);
              try {
                window.localStorage.setItem(MODEL_STORAGE_KEY, DEFAULT_GEMINI_MODEL);
              } catch {
                // ignore
              }
              setMessages(prev => [
                ...prev,
                {
                  role: 'assistant',
                  content: `🔒 **${fallbackError.message}** — Upgrade to **VidyAI Pro** to unlock ${getModelLabel(requestModel)}.`
                }
              ]);
              onOpenUpgrade?.(getModelLabel(requestModel));
            } else {
              setMessages(prev => [
                ...prev,
                {
                  role: 'assistant',
                  content: `⚠️ We encountered an issue connecting to the VidyAI Engine. Please check your internet connection and try again.`
                }
              ]);
            }
            setIsLoading(false);
            setStreamingText('');
            setStreamingMeta(null);
            streamMetaRef.current = null;
          }
        },
        (meta: ChatStreamMeta) => {
          streamMetaRef.current = meta;
          setStreamingMeta(meta);
        },
        (stats: ChatStreamStats) => {
          streamStatsRef.current = stats;
        }
      );
    } else {
      try {
        const data = await api.chat({
          messages: nextHistory,
          grade: activeGrade,
          subject: activeSubject,
          student_name: studentName,
          language: personalPreferences?.language || language,
          socratic_mode: socraticMode,
          model: requestModel,
          authToken,
          board: 'GSEB',
          medium: 'English',
          personalPreferences: personalPreferences || null,
          enableImageSearch,
        });
        const assistantMsg: ChatMessage = {
          role: 'assistant',
          content: data.reply,
          grade_tier: data.grade_tier,
          is_out_of_scope: data.is_out_of_scope,
          image_url: data.image_url,
          images: data.images && data.images.length > 0 ? data.images : undefined,
          image_search_query: data.image_search_query,
          action_type: data.action_type,
          model_used: data.model_used || requestModel,
          model_display_name: getModelLabel(data.model_used || requestModel, data.model_display_name),
          requested_model: data.requested_model || requestModel,
          requested_model_display_name: getModelLabel(data.requested_model || requestModel, data.requested_model_display_name),
          fallback_used: Boolean(data.fallback_used),
          fallback_reason: data.fallback_reason || undefined,
          response_time_ms: data.response_time_ms,
          token_count: data.token_count,
        };
        setMessages(prev => [...prev, assistantMsg]);
        setFollowups(data.suggested_followups || []);
        setCitations(data.citations || []);
        onSaveMessage?.('assistant', data.reply, {
          grade_tier: data.grade_tier,
          is_out_of_scope: data.is_out_of_scope,
          image_url: data.image_url,
          images: assistantMsg.images,
          image_search_query: assistantMsg.image_search_query,
          action_type: data.action_type,
          model_used: assistantMsg.model_used,
          model_display_name: assistantMsg.model_display_name,
          requested_model: assistantMsg.requested_model,
          requested_model_display_name: assistantMsg.requested_model_display_name,
          fallback_used: assistantMsg.fallback_used,
          fallback_reason: assistantMsg.fallback_reason
        });

        if (autoVoice && data.reply) {
          handleSpeakMessage(data.reply, nextHistory.length);
        }
      } catch (err: any) {
        if (err instanceof ProRequiredError) {
          setSelectedModel(DEFAULT_GEMINI_MODEL);
          try {
            window.localStorage.setItem(MODEL_STORAGE_KEY, DEFAULT_GEMINI_MODEL);
          } catch {
            // ignore
          }
          setMessages(prev => [
            ...prev,
            {
              role: 'assistant',
              content: `🔒 **${err.message}** — Please upgrade to **VidyAI Pro** to unlock ${getModelLabel(requestModel)}.`
            }
          ]);
          onOpenUpgrade?.(getModelLabel(requestModel));
        } else {
          setMessages(prev => [
            ...prev,
            {
              role: 'assistant',
              content: `⚠️ Failed to get answer. Error: ${err.message || 'Unknown network error'}`
            }
          ]);
        }
      } finally {
        setIsLoading(false);
      }
    }
  };

  const handleCopy = (text: string, index: number) => {
    navigator.clipboard.writeText(text);
    setCopiedIndex(index);
    setTimeout(() => setCopiedIndex(null), 2000);
  };

  const handleSaveToNotebook = async (text: string, index: number) => {
    const studentId = `stu_${(studentName || 'student').toLowerCase().replace(/\s+/g, '_')}`;
    // Extract title from first line or preceding user message
    let noteTitle = `Std ${grade} ${subject} Note`;
    const headingMatch = text.match(/^#+\s*(.+)$/m);
    if (headingMatch) {
      noteTitle = headingMatch[1].trim();
    } else if (index > 0 && messages[index - 1]?.role === 'user') {
      const q = messages[index - 1].content.trim();
      noteTitle = q.length > 40 ? q.slice(0, 40) + '...' : q;
    }

    try {
      await api.createStudyNote({
        student_id: studentId,
        standard: grade,
        subject,
        title: noteTitle,
        content: text,
        tags: ['Saved from Chat', subject, `Std ${grade}`]
      });
      setSavedNoteIndex(index);
      setTimeout(() => setSavedNoteIndex(null), 2500);
    } catch (err) {
      console.error('Failed to save to notebook:', err);
    }
  };

  // Curated Starter Prompts aligned with GSEB English Medium
  const getStarterPrompts = () => {
    if (grade <= 5) {
      return [
        { label: '🎨 Draw a Monkey', prompt: 'make image of monkey and tell me 3 fun facts about its habitat for EVS', category: 'Visual Art & Science' },
        { label: '🌟 Three Little Pigs Story', prompt: 'Tell me the Three Little Pigs story from GSEB Class 1 English and teach me 3 new words!', category: 'English' },
        { label: '🍎 Fun Addition & Shapes', prompt: 'Teach me addition using colorful fruits and everyday shapes like triangles and circles.', category: 'Mathematics' },
        { label: '🌿 Plants & Flowers (EVS)', prompt: 'Explain the parts of a plant (roots, stem, leaves, flower) for Class 4 EVS.', category: 'EVS' }
      ];
    }
    if (grade <= 8) {
      return [
        { label: '🎨 Draw an Elephant', prompt: 'make image of elephant and explain the matriarch and its trunk adaptations', category: 'Visual Science' },
        { label: '🔬 Photosynthesis Process', prompt: 'Explain the process of photosynthesis and write its chemical equation for GSEB Class 7 Science.', category: 'Science' },
        { label: '📐 Linear Equations in 1 Variable', prompt: 'How do I solve linear equations like 2x + 7 = 15? Give step-by-step Socratic hints.', category: 'Mathematics' },
        { label: '🏰 The Mughal Empire', prompt: 'Who was Shah Jahan and why is his reign known as the Golden Age of Mughal architecture?', category: 'Social Science' }
      ];
    }
    if (grade <= 10) {
      return [
        { label: '🎨 Diagram of Solar System', prompt: 'show me a picture of solar system and explain the planets for GSEB Science', category: 'Visual Astronomy' },
        { label: '🏛️ Shah Jahan & Cultural Heritage', prompt: 'Who was Shah Jahan? Detail his architecture (Taj Mahal, Red Fort, Peacock Throne) for GSEB Std 10 Social Science Board exams.', category: 'Social Science' },
        { label: '⚡ Ohm’s Law & Electric Circuits', prompt: 'State Ohm\'s Law with mathematical formula V = IR, circuit diagram explanation, and 2-mark GSEB Board exam tips.', category: 'Science' },
        { label: '🔢 Quadratic Equations Formula', prompt: 'Explain the quadratic formula x = (-b ± √(b² - 4ac)) / (2a) with derivation and a solved example.', category: 'Mathematics' }
      ];
    }
    return [
      { label: '🎨 Diagram of Human Heart', prompt: 'draw a diagram of human heart and explain double circulation for GSEB Biology', category: 'Visual Biology' },
      { label: '⚡ Coulomb’s Law Derivation', prompt: 'Derive Coulomb\'s Law in vector form with permittivity of free space for GSEB Standard 12 Physics.', category: 'Physics' },
      { label: '🧪 Electrochemistry & Nernst Equation', prompt: 'Explain the Nernst Equation and its derivation for calculating cell potential in Standard 12 Chemistry.', category: 'Chemistry' },
      { label: '🧬 DNA Replication & Transcription', prompt: 'Describe the central dogma of molecular biology and DNA replication fork mechanisms for Standard 12 Biology.', category: 'Biology' }
    ];
  };

  const starterPrompts = getStarterPrompts();

  return (
    <div className="flex-1 min-h-0 flex w-full bg-[#FAF9F5] text-[#1F1E1D] relative overflow-hidden">
      <div className="flex-1 min-w-0 min-h-0 flex flex-col relative overflow-hidden">
      {/* Main Conversation Canvas */}
      <div 
        ref={chatContainerRef}
        onScroll={handleContainerScroll}
        className="flex-1 min-h-0 overflow-y-auto px-4 md:px-8 py-6"
      >
        <div className="max-w-3xl mx-auto space-y-6">
          
          {messages.length === 0 ? (
            /* Empty State / Welcome Screen (Above-the-fold optimized) */
            <div className="py-5 md:py-8 flex flex-col items-center justify-center text-center space-y-4 animate-fadeIn">
              <VidyAILogo size="md" className="shadow-xs" />

              <div className="space-y-1.5 max-w-lg">
                <h2 className="text-xl md:text-2xl font-bold tracking-tight text-[#1F1E1D]">
                  {studentName ? `Welcome to Class, ${studentName}!` : 'How can VidyAI help you today?'}
                </h2>
                <p className="text-xs sm:text-sm text-[#6B6862] leading-relaxed">
                  GSEB English Medium tutor for <strong className="text-[#1F1E1D]">Standard {grade} {subject}</strong>.
                  Ask concepts, numericals, or Board exam questions.
                </p>
              </div>

              {/* Starter Prompt Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full text-left pt-2">
                {starterPrompts.map((item, idx) => (
                  <button
                    key={idx}
                    onClick={() => handleSend(item.prompt)}
                    className="p-3.5 rounded-2xl bg-white hover:bg-[#FBFBFA] border border-[#E5E3DC] hover:border-[#C96442]/40 transition-all text-xs group shadow-xs hover:shadow-sm"
                  >
                    <span className="text-[10px] text-[#C96442] font-bold uppercase tracking-wider block mb-0.5">
                      {item.category}
                    </span>
                    <span className="text-[#1F1E1D] font-semibold text-xs sm:text-sm group-hover:text-[#C96442] transition-colors block">
                      {item.label}
                    </span>
                    <p className="text-[#6B6862] text-[11px] mt-1 line-clamp-1 leading-relaxed">
                      {item.prompt}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            /* Message Stream */
            <div className="space-y-6">
              {messages.map((msg, index) => {
                const isUser = msg.role === 'user';
                const isOutOfScope = msg.is_out_of_scope;

                return (
                  <div
                    key={index}
                    className={`flex flex-col ${isUser ? 'items-end' : 'items-start'} space-y-1.5`}
                  >
                    {/* Role Header */}
                    <div className="flex items-center gap-2 px-1 text-xs text-[#6B6862]">
                      {isUser ? (
                        <div className="flex items-center gap-1.5">
                          <span className="font-semibold text-[#1F1E1D]">You</span>
                          {avatar?.type === 'photo' && avatar.photoDataUrl ? (
                            <img
                              src={avatar.photoDataUrl}
                              alt="You"
                              className="w-5 h-5 rounded-full object-cover border border-[#E5E3DC]"
                            />
                          ) : avatar?.type === 'emoji' && avatar.emoji ? (
                            <span className="text-sm leading-none">{avatar.emoji}</span>
                          ) : null}
                        </div>
                      ) : (
                        <div className="flex items-center flex-wrap gap-1.5">
                          <VidyAILogo size={18} />
                          <span className="font-semibold text-[#1F1E1D]">VidyAI Teacher</span>
                          <span className="text-[10px] text-[#949088]">• Std {grade} {subject}</span>
                          {(msg.model_display_name || msg.model_used) && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-[#F3F1EC] border border-[#E5E3DC] text-[#6B6862] font-medium">
                              {getModelLabel(msg.model_used, msg.model_display_name)}
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Message Container */}
                    <div
                      className={`rounded-2xl px-5 py-4 text-[14.5px] max-w-2xl leading-relaxed ${
                        isUser
                          ? 'bg-[#ECE9E2] text-[#1F1E1D] rounded-tr-sm shadow-xs'
                          : isOutOfScope
                          ? 'bg-amber-500/10 text-amber-900 border border-amber-500/20 rounded-tl-sm'
                          : 'bg-white text-[#1F1E1D] border border-[#E5E3DC] rounded-tl-sm shadow-xs'
                      }`}
                    >
                      {!isUser && msg.images && msg.images.length > 0 && (
                        <ChatImageGrid images={msg.images} query={msg.image_search_query} />
                      )}
                      <MarkdownWithMath 
                        content={msg.content} 
                        latexAllowed={grade >= 6} 
                      />
                    </div>

                    {/* Subtle fallback notice when a different model answered */}
                    {!isUser && msg.fallback_used && (msg.model_display_name || msg.model_used) && (
                      <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200/80 text-[11px] text-amber-800 max-w-2xl">
                        <Info className="w-3 h-3 text-amber-600 shrink-0" />
                        <span>
                          {msg.requested_model && msg.requested_model !== msg.model_used
                            ? `Switched from ${getModelLabel(msg.requested_model, msg.requested_model_display_name)} to ${getModelLabel(msg.model_used, msg.model_display_name)}`
                            : `Answered using ${getModelLabel(msg.model_used, msg.model_display_name)}`}
                          {msg.fallback_reason ? ` (${msg.fallback_reason})` : ''}.
                        </span>
                      </div>
                    )}

                    {/* Developer Mode Debug Metadata */}
                    {!isUser && developerMode && (
                      <div className="flex flex-wrap items-center gap-2 px-2.5 py-1 rounded-lg bg-[#F3F1EC] border border-[#E5E3DC] text-[10px] font-mono text-[#6B6862] max-w-2xl">
                        <span>model: <strong className="text-[#1F1E1D]">{msg.model_used || '—'}</strong></span>
                        <span>•</span>
                        <span>time: <strong className="text-[#1F1E1D]">{typeof msg.response_time_ms === 'number' ? `${msg.response_time_ms}ms` : '—'}</strong></span>
                        <span>•</span>
                        <span>tokens: <strong className="text-[#1F1E1D]">{typeof msg.token_count === 'number' ? msg.token_count : '—'}</strong></span>
                      </div>
                    )}

                    {/* Actions for Assistant Message */}
                    {!isUser && (
                      <div className="flex items-center gap-2 px-1 pt-1 text-xs text-[#6B6862]">
                        <button
                          onClick={() => handleCopy(msg.content, index)}
                          className="flex items-center gap-1 p-1 hover:text-[#1F1E1D] transition-colors"
                          title="Copy text"
                        >
                          {copiedIndex === index ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          <span className="text-[11px]">{copiedIndex === index ? 'Copied' : 'Copy'}</span>
                        </button>

                        <button
                          onClick={() => handleSpeakMessage(msg.content, index)}
                          className={`flex items-center gap-1 p-1 transition-colors ${
                            speakingIndex === index ? 'text-[#C96442] font-bold' : 'hover:text-[#1F1E1D]'
                          }`}
                          title="Read aloud"
                        >
                          {speakingIndex === index ? (
                            <VolumeX className="w-3.5 h-3.5 text-[#C96442]" />
                          ) : (
                            <Volume2 className="w-3.5 h-3.5" />
                          )}
                          <span className="text-[11px]">{speakingIndex === index ? 'Stop Audio' : 'Listen'}</span>
                        </button>

                        <button
                          onClick={() => handleSaveToNotebook(msg.content, index)}
                          className={`flex items-center gap-1 p-1 transition-colors ${
                            savedNoteIndex === index ? 'text-emerald-700 font-bold' : 'hover:text-[#C96442]'
                          }`}
                          title="Save this explanation to your Study Notebook"
                        >
                          {savedNoteIndex === index ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Bookmark className="w-3.5 h-3.5" />
                          )}
                          <span className="text-[11px]">{savedNoteIndex === index ? 'Saved to Notebook!' : 'Save Note'}</span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}

              {/* Streaming Indicator */}
              {isLoading && streamingText && (
                <div className="flex flex-col items-start space-y-1.5">
                  <div className="flex items-center flex-wrap gap-1.5 px-1 text-xs text-[#6B6862]">
                    <VidyAILogo size={18} animated={true} />
                    <span className="font-semibold text-[#1F1E1D]">VidyAI Teacher</span>
                    <span className="text-[10px] text-[#949088]">• Thinking...</span>
                    {(streamingMeta?.model_display_name || streamingMeta?.model_used || selectedModel) && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-[#F3F1EC] border border-[#E5E3DC] text-[#6B6862] font-medium">
                        {getModelLabel(streamingMeta?.model_used || selectedModel, streamingMeta?.model_display_name)}
                      </span>
                    )}
                  </div>
                  <div className="rounded-2xl rounded-tl-sm px-5 py-4 text-[14.5px] max-w-2xl bg-white text-[#1F1E1D] border border-[#E5E3DC] shadow-xs">
                    {streamingMeta?.images && streamingMeta.images.length > 0 && (
                      <ChatImageGrid
                        images={streamingMeta.images}
                        query={streamingMeta.image_search_query || undefined}
                      />
                    )}
                    <MarkdownWithMath content={streamingText} latexAllowed={grade >= 6} />
                    <span className="inline-block w-2 h-4 bg-[#C96442] ml-1 animate-pulse align-middle" />
                  </div>
                  {streamingMeta?.fallback_used && (streamingMeta?.model_display_name || streamingMeta?.model_used) && (
                    <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200/80 text-[11px] text-amber-800 max-w-2xl">
                      <Info className="w-3 h-3 text-amber-600 shrink-0" />
                      <span>
                        {streamingMeta.requested_model && streamingMeta.requested_model !== streamingMeta.model_used
                          ? `Switched from ${getModelLabel(streamingMeta.requested_model, streamingMeta.requested_model_display_name)} to ${getModelLabel(streamingMeta.model_used, streamingMeta.model_display_name)}`
                          : `Answered using ${getModelLabel(streamingMeta.model_used, streamingMeta.model_display_name)}`}
                        {streamingMeta.fallback_reason ? ` (${streamingMeta.fallback_reason})` : ''}.
                      </span>
                    </div>
                  )}
                </div>
              )}

              {/* Thinking / Loading Placeholder */}
              {isLoading && !streamingText && (
                <div className="flex items-center gap-2 p-3 text-xs text-[#6B6862]">
                  <VidyAILogo size={18} animated={true} />
                  <span>Consulting GSEB Standard {consultingGrade || grade} curriculum...</span>
                </div>
              )}

              {/* Suggested Follow-up Questions */}
              {followups.length > 0 && !isLoading && (
                <div className="pt-2 pl-2">
                  <p className="text-[11px] font-bold text-[#949088] uppercase tracking-wider mb-2">
                    Suggested Next Questions:
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {followups.map((f, i) => (
                      <button
                        key={i}
                        onClick={() => handleSend(f)}
                        className="px-3.5 py-1.5 rounded-xl bg-white hover:bg-[#F3F1EC] text-[#1F1E1D] border border-[#E5E3DC] hover:border-[#C96442]/40 text-xs transition-colors shadow-xs flex items-center gap-1.5"
                      >
                        <Sparkles className="w-3 h-3 text-[#C96442]" />
                        <span>{f}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

        </div>
      </div>

      {/* Claude Prompt Bar (Pinned Cleanly at Bottom of Chat Viewport) */}
      <div className="flex-shrink-0 bg-[#FAF9F5] border-t border-[#E5E3DC]/60 pt-2 pb-3 px-4 z-20">
        <div className="max-w-3xl mx-auto">
          {/* Compact VidyAI Model Selector above the chat input box */}
          <div className="flex items-center justify-between gap-2 mb-2 px-0.5">
            <ModelSelector
              value={selectedModel}
              onChange={handleModelChange}
              disabled={isLoading}
              isPro={isPro}
              onRequirePro={(opt) => onOpenUpgrade?.(opt.label)}
            />
          </div>

          <div className="rounded-2xl border border-[#E5E3DC] bg-white shadow-sm focus-within:border-[#C96442] focus-within:ring-2 focus-within:ring-[#C96442]/10 transition-all claude-prompt-box p-3">
            
            {/* Multi-line Auto-expanding Textarea */}
            <textarea
              ref={textareaRef}
              value={inputText}
              onChange={handleInputChange}
              onKeyDown={handleKeyDown}
              placeholder={`Ask anything about Standard ${grade} ${subject}...`}
              rows={1}
              className="w-full bg-transparent text-sm text-[#1F1E1D] placeholder-[#949088] focus:outline-none resize-none max-h-44 py-1 leading-relaxed"
            />

            {/* Bottom Row Controls */}
            <div className="flex items-center justify-between pt-2 border-t border-[#F3F1EC] mt-1.5">
              {/* Left Action Buttons */}
              <div className="flex items-center gap-1.5 text-xs">
                {onOpenDoubtUpload && (
                  <button
                    type="button"
                    onClick={onOpenDoubtUpload}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-xl text-[#6B6862] hover:text-[#1F1E1D] hover:bg-[#F3F1EC] transition-colors"
                    title="Upload photo of textbook problem / doubt"
                  >
                    <Paperclip className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline text-[11px] font-medium">Photo Doubt</span>
                  </button>
                )}
                {onOpenWhiteboard && (
                  <button
                    type="button"
                    onClick={onOpenWhiteboard}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-xl text-[#6B6862] hover:text-[#1F1E1D] hover:bg-[#F3F1EC] transition-colors"
                    title="Open drawing whiteboard"
                  >
                    <PenTool className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline text-[11px] font-medium">Whiteboard</span>
                  </button>
                )}
                {onOpenImageSearch && (
                  <button
                    type="button"
                    onClick={onOpenImageSearch}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-xl text-[#6B6862] hover:text-[#C96442] hover:bg-[#FBF0EB] transition-colors"
                    title="Search real educational photos & labeled diagrams"
                  >
                    <Search className="w-3.5 h-3.5 text-[#C96442]" />
                    <span className="hidden sm:inline text-[11px] font-medium">Image Search</span>
                  </button>
                )}
              </div>

              {/* Right Send Button */}
              <button
                type="button"
                onClick={() => handleSend()}
                disabled={!inputText.trim() || isLoading}
                className={`p-2 rounded-xl transition-all flex items-center justify-center ${
                  inputText.trim() && !isLoading
                    ? 'bg-[#C96442] text-white hover:bg-[#B55535] shadow-xs scale-105'
                    : 'bg-[#F3F1EC] text-[#949088] cursor-not-allowed'
                }`}
                title="Send message (Enter)"
              >
                <ArrowUp className="w-4 h-4 stroke-[2.5]" />
              </button>
            </div>

          </div>

          {/* Claude Subtext */}
          <p className="text-center text-[11px] text-[#949088] mt-1.5">
            VidyAI is strictly aligned with GSEB English Medium (Standards 1 to 12)
          </p>
        </div>
      </div>

      {/* GSEB Textbooks Library Modal */}
      <GsebBooksModal
        isOpen={isGsebModalOpen}
        onClose={() => setIsGsebModalOpen(false)}
        selectedGrade={grade}
        onSwitchStandard={onOpenGradeModal}
        onSelectBook={(selectedGrade, selectedSubject) => {
          handleGradeChange(selectedGrade);
          handleSubjectChange(selectedSubject);
        }}
        onAskChapter={(selectedGrade, selectedSubject, chapterTitle, chapterNo) => {
          handleGradeChange(selectedGrade);
          handleSubjectChange(selectedSubject);
          const prompt = `Can you explain Chapter ${chapterNo ? `${chapterNo}: ` : ''}"${chapterTitle}" from GSEB Standard ${selectedGrade} ${selectedSubject}? What are the core concepts, definitions, and GSEB exam points?`;
          setInputText(prompt);
          if (textareaRef.current) {
            textareaRef.current.style.height = 'auto';
            textareaRef.current.focus();
          }
        }}
      />
      </div>

      {/* Collapsible Warm-Cream Formulas, Scratchpad & Board Tips Companion */}
      <FormulaDrawer
        isOpen={effectiveFormulaDrawerOpen}
        onClose={() => setFormulaDrawerOpen(false)}
        grade={grade}
        subject={subject}
        onSaveScratchpad={onSaveNote}
      />
    </div>
  );
};
