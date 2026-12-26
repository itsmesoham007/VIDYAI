'use client';

import React, { useState, useEffect, useRef } from 'react';
import { 
  GraduationCap, 
  BookOpen, 
  MessageSquare, 
  PanelLeftClose, 
  PanelLeftOpen, 
  Plus, 
  History,
  Trash2,
  X,
  BarChart3,
  Bookmark,
  FileText,
  Award,
  Crown,
  Heart,
  Code2,
  Lightbulb,
  Calculator,
  SlidersHorizontal,
  ChevronDown,
  Camera,
  PenTool,
  Layers,
  RotateCcw,
  LogOut,
  Search,
} from 'lucide-react';
import { LoadingScreen } from '@/components/LoadingScreen';
import { AuthScreen } from '@/components/AuthScreen';
import { StandardSelectionScreen } from '@/components/StandardSelectionScreen';
import { UpgradeProModal } from '@/components/UpgradeProModal';
import { FlashcardsModal } from '@/components/FlashcardsModal';
import { DoubtPhotoUpload } from '@/components/DoubtPhotoUpload';
import { WhiteboardModal } from '@/components/WhiteboardModal';
import { SocraticHintBar } from '@/components/SocraticHintBar';
import { ChatWrapper } from '@/components/ChatWrapper';
import { BooksAndSwadhyayHub } from '@/components/BooksAndSwadhyayHub';
import { VidyAIChatHistory, ChatSession } from '@/lib/chatHistory';
import { VidyAILogo } from '@/components/VidyAILogo';
import { StudentDashboard } from '@/components/StudentDashboard';
import { StudyNotebook } from '@/components/StudyNotebook';
import { GsebPapersHub } from '@/components/GsebPapersHub';
import { TestCenter } from '@/components/TestCenter';
import { ImageSearch, ImageSearchModal } from '@/components/ImageSearch';
import { SettingsMenu } from '@/components/SettingsMenu';
import { SettingsModals, ActiveSettingsModal } from '@/components/SettingsModals';
import { api, UserSubscription, ImageSearchResult } from '@/lib/api';
import {
  VidyAISettings,
  DEFAULT_SETTINGS,
  loadSettings,
  saveSettings,
  applyThemeToDocument,
  ThemeMode,
} from '@/lib/settings';
import { getCanonicalSubjectsForGrade, resolveCanonicalSubject } from '@/lib/subjects';
import {
  auth,
  isFirebaseConfigured,
  onAuthStateChanged,
  signOut,
  saveUserProfile,
  loadSavedUserProfile,
  clearUserProfile,
  buildProfileFromFirebaseUser,
  getFirebaseIdToken,
  VidyaUserProfile
} from '@/lib/firebase';

export type PortalViewMode = 'chat' | 'books' | 'dashboard' | 'notebook' | 'papers' | 'test_center' | 'image_search';

export default function Home() {
  const [viewMode, setViewMode] = useState<PortalViewMode>('chat');
  const [grade, setGrade] = useState<number>(10);
  const [subject, setSubject] = useState<string>('Social Science');
  const [language, setLanguage] = useState<string>('en');
  const [socraticMode, setSocraticMode] = useState<boolean>(true);
  const [availableSubjects, setAvailableSubjects] = useState<string[]>(getCanonicalSubjectsForGrade(10));
  const [curriculumTopics, setCurriculumTopics] = useState<string[]>([]);
  const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(true);

  // Auth & Student Profile State
  const [authUser, setAuthUser] = useState<VidyaUserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [needsStandardSelection, setNeedsStandardSelection] = useState<boolean>(false);
  const [studentName, setStudentName] = useState<string>('');
  const [subscription, setSubscription] = useState<UserSubscription | null>(null);
  const [isUpgradeModalOpen, setIsUpgradeModalOpen] = useState<boolean>(false);
  const [upgradeLockedModel, setUpgradeLockedModel] = useState<string | undefined>(undefined);
  const isPro = Boolean(subscription?.is_pro);

  // Focused study tool modals inside Chat & Tests
  const [isDoubtOpen, setIsDoubtOpen] = useState<boolean>(false);
  const [isHintBarOpen, setIsHintBarOpen] = useState<boolean>(false);
  const [isWhiteboardOpen, setIsWhiteboardOpen] = useState<boolean>(false);
  const [isFlashcardsOpen, setIsFlashcardsOpen] = useState<boolean>(false);
  const [isImageSearchModalOpen, setIsImageSearchModalOpen] = useState<boolean>(false);
  const [isFormulaDrawerOpen, setIsFormulaDrawerOpen] = useState<boolean>(false);
  const [isSidebarToolsOpen, setIsSidebarToolsOpen] = useState<boolean>(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);
  const [activeSettingsModal, setActiveSettingsModal] = useState<ActiveSettingsModal>(null);
  const [settings, setSettings] = useState<VidyAISettings>(DEFAULT_SETTINGS);
  const [focusInputSignal, setFocusInputSignal] = useState<number>(0);
  const [avatarError, setAvatarError] = useState<boolean>(false);
  const [chatInitialPrompt, setChatInitialPrompt] = useState<string>('');
  const [loaderProgress, setLoaderProgress] = useState<number>(12);
  const [loaderMessage, setLoaderMessage] = useState<string>('Starting VidyAI...');
  const [loaderExiting, setLoaderExiting] = useState<boolean>(false);
  const [bootDone, setBootDone] = useState<boolean>(false);

  // Chat History Engine State (vidyai_chat_sessions_v1)
  const [chatHistoryEngine, setChatHistoryEngine] = useState<VidyAIChatHistory | null>(null);
  const [chatSessions, setChatSessions] = useState<ChatSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [activeSession, setActiveSession] = useState<ChatSession | null>(null);

  // Initialize VidyAIChatHistory on client mount
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const history = new VidyAIChatHistory({
        onLoadSession: (session) => {
          setActiveSessionId(session.id);
          setActiveSession(session);
          setViewMode('chat');
          const match = session.standard?.match(/\d+/);
          if (match) {
            const parsed = parseInt(match[0], 10);
            if (parsed >= 1 && parsed <= 12) setGrade(parsed);
          }
          if (session.subject) setSubject(session.subject);
        },
        onNewSession: (session) => {
          setActiveSessionId(session?.id || null);
          setActiveSession(session);
          setChatInitialPrompt('');
          setViewMode('chat');
        }
      });

      setChatHistoryEngine(history);
      setChatSessions([...history.sessions]);
      setActiveSessionId(history.activeSessionId);
      if (history.activeSessionId) {
        const found = history.sessions.find(s => s.id === history.activeSessionId);
        setActiveSession(found || null);
      }
    }
  }, []);

  // Load client settings, apply theme, and subscribe to OS color scheme changes
  useEffect(() => {
    const loaded = loadSettings();
    setSettings(loaded);
    setSocraticMode(loaded.taskSettings.defaultSocraticMode);
    applyThemeToDocument(loaded.theme);
  }, []);

  useEffect(() => {
    applyThemeToDocument(settings.theme);
    if (settings.theme !== 'system' || typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => applyThemeToDocument('system');
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, [settings.theme]);

  const handleUpdateSettings = (patch: Partial<VidyAISettings>) => {
    setSettings((prev) => {
      const next: VidyAISettings = { ...prev, ...patch };
      saveSettings(next);
      return next;
    });
  };

  const handleThemeChange = (theme: ThemeMode) => {
    handleUpdateSettings({ theme });
  };

  // Global Keyboard Shortcuts: Ctrl+K, Ctrl+/, Ctrl+B, Ctrl+L, Alt+S
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if ((e.metaKey || e.ctrlKey) && key === 'k') {
        e.preventDefault();
        handleStartNewConversation();
      } else if ((e.metaKey || e.ctrlKey) && key === '/') {
        e.preventDefault();
        setIsSettingsOpen(false);
        setActiveSettingsModal('shortcuts');
      } else if ((e.metaKey || e.ctrlKey) && key === 'b') {
        e.preventDefault();
        setIsSidebarOpen((prev) => !prev);
      } else if ((e.metaKey || e.ctrlKey) && key === 'l') {
        e.preventDefault();
        setViewMode('chat');
        setFocusInputSignal((n) => n + 1);
      } else if (e.altKey && key === 's') {
        e.preventDefault();
        setIsSidebarOpen(true);
        setIsSettingsOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [chatHistoryEngine, grade, subject]);

  const handleStartNewConversation = (overrideSubject?: string, overrideGrade?: number) => {
    const targetGrade = overrideGrade ?? grade;
    const targetSubject = resolveCanonicalSubject(targetGrade, overrideSubject ?? subject);
    if (chatHistoryEngine) {
      const newSession = chatHistoryEngine.startNewConversation(`Standard ${targetGrade}`, targetSubject);
      setChatSessions([...chatHistoryEngine.sessions]);
      setActiveSessionId(newSession.id);
      setActiveSession(newSession);
    }
    setChatInitialPrompt('');
    setViewMode('chat');
    closeMobileSidebar();
  };

  const navigateToChatScoped = (prompt?: string, targetSub?: string, targetGrade?: number) => {
    const nextGrade = targetGrade ?? grade;
    if (targetGrade) handleSelectGrade(targetGrade);
    const nextSubject = targetSub ? resolveCanonicalSubject(nextGrade, targetSub) : resolveCanonicalSubject(nextGrade, subject);
    if (targetSub) setSubject(nextSubject);

    // If navigating from another hub into a different subject while current chat has messages, start fresh thread
    if (
      activeSession &&
      activeSession.messages &&
      activeSession.messages.length > 0 &&
      resolveCanonicalSubject(nextGrade, activeSession.subject) !== nextSubject
    ) {
      handleStartNewConversation(nextSubject, nextGrade);
    }
    if (prompt) setChatInitialPrompt(prompt);
    setViewMode('chat');
  };

  const handleSelectSession = (sessionId: string) => {
    if (chatHistoryEngine) {
      const session = chatHistoryEngine.selectSession(sessionId);
      if (session) {
        setChatSessions([...chatHistoryEngine.sessions]);
        setActiveSessionId(session.id);
        setActiveSession(session);
      }
    }
    setViewMode('chat');
    closeMobileSidebar();
  };

  const handleDeleteSession = (sessionId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (chatHistoryEngine) {
      chatHistoryEngine.deleteSession(sessionId, e);
      setChatSessions([...chatHistoryEngine.sessions]);
      setActiveSessionId(chatHistoryEngine.activeSessionId);
      const nextActive = chatHistoryEngine.sessions.find(s => s.id === chatHistoryEngine.activeSessionId);
      setActiveSession(nextActive || null);
    }
  };

  const handleClearAllHistory = () => {
    if (chatHistoryEngine) {
      chatHistoryEngine.clearAllHistory();
      setChatSessions([]);
      setActiveSessionId(null);
      setActiveSession(null);
    }
  };

  const handleSaveChatMessage = (role: 'user' | 'assistant', content: string, extra?: Partial<any>) => {
    if (chatHistoryEngine) {
      const activeSubj = (extra && typeof extra.subject === 'string' && extra.subject) ? extra.subject : subject;
      const updatedSession = chatHistoryEngine.addMessage(role, content, `Standard ${grade}`, activeSubj, extra);
      setChatSessions([...chatHistoryEngine.sessions]);
      setActiveSessionId(updatedSession.id);
      setActiveSession({ ...updatedSession });
    }
  };


  const explicitAuthRef = useRef<boolean>(false);

  // Auth & Onboarding Gate: Check persisted/Firebase sign-in state before Standard Selection
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.innerWidth < 768) {
      setIsSidebarOpen(false);
    }

    const applySavedProfile = (profile: VidyaUserProfile) => {
      setAuthUser(profile);
      const displayName = profile.name && profile.name !== 'Guest Student' ? profile.name : '';
      setStudentName(displayName);
      if (profile.selectedStandard && profile.selectedStandard >= 1 && profile.selectedStandard <= 12) {
        setGrade(profile.selectedStandard);
        const subs = getCanonicalSubjectsForGrade(profile.selectedStandard);
        setAvailableSubjects(subs);
        setSubject(subs.includes('Social Science') ? 'Social Science' : subs[0]);
        if (!explicitAuthRef.current) {
          setNeedsStandardSelection(false);
        }
      } else {
        setNeedsStandardSelection(true);
      }
    };

    const existing = loadSavedUserProfile();

    if (isFirebaseConfigured && auth) {
      const unsubscribe = onAuthStateChanged(auth, (fbUser) => {
        if (fbUser) {
          const latestSaved = loadSavedUserProfile();
          const preservedName =
            latestSaved && latestSaved.uid === fbUser.uid ? latestSaved.name : undefined;
          const profile = buildProfileFromFirebaseUser(fbUser, latestSaved, preservedName);
          saveUserProfile(profile);
          applySavedProfile(profile);
        } else if (existing && existing.isGuest) {
          applySavedProfile(existing);
        } else {
          setAuthUser(null);
          setNeedsStandardSelection(false);
        }
        setAuthLoading(false);
      });
      return () => unsubscribe();
    } else {
      if (existing) {
        applySavedProfile(existing);
      } else {
        setAuthUser(null);
        setNeedsStandardSelection(false);
      }
      setAuthLoading(false);
    }
  }, []);

  const handleAuthSuccess = (profile: VidyaUserProfile) => {
    explicitAuthRef.current = true;
    const existing = loadSavedUserProfile();
    const merged: VidyaUserProfile = {
      ...profile,
      selectedStandard:
        existing && existing.uid === profile.uid ? existing.selectedStandard : null,
    };
    saveUserProfile(merged);
    setAuthUser(merged);
    const displayName = merged.name && merged.name !== 'Guest Student' ? merged.name : '';
    setStudentName(displayName);
    // Automatically transition to the Standard Selection screen after sign-in / sign-up
    setNeedsStandardSelection(true);
  };

  const handleStandardScreenComplete = (selectedStd: number, displayName: string) => {
    explicitAuthRef.current = false;
    setGrade(selectedStd);
    const cleanName = displayName && displayName !== 'Guest Student' ? displayName.trim() : '';
    setStudentName(cleanName);

    const validSubjs = getCanonicalSubjectsForGrade(selectedStd);
    const nextSubject = validSubjs.includes(subject) ? subject : resolveCanonicalSubject(selectedStd, subject);
    if (nextSubject !== subject) {
      setSubject(nextSubject);
    }

    if (authUser) {
      const updatedProfile: VidyaUserProfile = {
        ...authUser,
        name: displayName.trim() || authUser.name || 'Guest Student',
        selectedStandard: selectedStd,
      };
      saveUserProfile(updatedProfile);
      setAuthUser(updatedProfile);
    }

    // If an active chat belongs to a different Standard, start a fresh session for the new Standard
    const activeStdMatch = activeSession?.standard?.match(/\d+/);
    const activeStd = activeStdMatch ? parseInt(activeStdMatch[0], 10) : null;
    if (activeSession && activeStd !== selectedStd) {
      handleStartNewConversation(nextSubject, selectedStd);
    }

    setNeedsStandardSelection(false);
  };

  const handleSignOut = async () => {
    explicitAuthRef.current = false;
    try {
      if (isFirebaseConfigured && auth) {
        await signOut(auth);
      }
    } catch (e) {
      console.warn('Firebase signOut error:', e);
    }
    clearUserProfile();
    setAuthUser(null);
    setSubscription(null);
    setIsUpgradeModalOpen(false);
    setUpgradeLockedModel(undefined);
    setStudentName('');
    setNeedsStandardSelection(false);
  };

  // Sync live VidyAI Pro subscription status from backend for signed-in Firebase users
  useEffect(() => {
    let cancelled = false;
    const syncSubscription = async () => {
      if (!authUser || authUser.isGuest) {
        setSubscription(null);
        return;
      }
      const token = await getFirebaseIdToken();
      if (!token || cancelled) return;
      try {
        const res = await api.getBillingStatus(token);
        if (!cancelled && res?.subscription) {
          setSubscription(res.subscription);
          setAuthUser((prev) => {
            if (!prev || prev.uid !== authUser.uid) return prev;
            const updated: VidyaUserProfile = {
              ...prev,
              is_pro: res.subscription.is_pro,
              plan_id: res.subscription.plan_id,
              razorpay_subscription_id: res.subscription.razorpay_subscription_id,
              pro_expires_at: res.subscription.pro_expires_at ?? null,
              subscription_status: res.subscription.subscription_status,
            };
            saveUserProfile(updated);
            return updated;
          });
        }
      } catch (err) {
        console.warn('Could not fetch subscription status:', err);
      }
    };
    syncSubscription();
    return () => {
      cancelled = true;
    };
  }, [authUser?.uid, authUser?.isGuest]);

  const handleOpenUpgrade = (lockedModelName?: string) => {
    setUpgradeLockedModel(lockedModelName);
    setIsUpgradeModalOpen(true);
  };

  const handleSubscriptionUpdated = (nextSub: UserSubscription) => {
    setSubscription(nextSub);
    setAuthUser((prev) => {
      if (!prev) return prev;
      const updated: VidyaUserProfile = {
        ...prev,
        is_pro: nextSub.is_pro,
        plan_id: nextSub.plan_id,
        razorpay_subscription_id: nextSub.razorpay_subscription_id,
        pro_expires_at: nextSub.pro_expires_at ?? null,
        subscription_status: nextSub.subscription_status,
      };
      saveUserProfile(updated);
      return updated;
    });
  };

  // Smooth branded boot loading sequence (waits for auth check to settle without resetting progress)
  const bootStartRef = useRef<number | null>(null);
  const authLoadingRef = useRef<boolean>(authLoading);
  useEffect(() => {
    authLoadingRef.current = authLoading;
  }, [authLoading]);

  useEffect(() => {
    if (bootDone) return;
    if (bootStartRef.current === null) {
      bootStartRef.current = Date.now();
    }
    const minDuration = 1200;
    const timers: ReturnType<typeof setTimeout>[] = [];
    let finished = false;

    const interval = setInterval(() => {
      if (finished) return;
      const elapsed = Date.now() - (bootStartRef.current ?? Date.now());
      const ratio = Math.min(1, elapsed / minDuration);
      const stillLoadingAuth = authLoadingRef.current;
      const target = stillLoadingAuth
        ? Math.min(82, Math.round(12 + ratio * 70))
        : Math.round(12 + ratio * 88);

      setLoaderProgress((prev) => Math.max(prev, target));

      if (target < 40) {
        setLoaderMessage('Starting VidyAI...');
      } else if (target < 75) {
        setLoaderMessage('Loading GSEB syllabus (Std 1–12)...');
      } else if (stillLoadingAuth) {
        setLoaderMessage('Checking your saved profile...');
      } else if (target < 99) {
        setLoaderMessage('Preparing your classroom...');
      } else {
        setLoaderMessage('Ready!');
      }

      if (!stillLoadingAuth && elapsed >= minDuration) {
        finished = true;
        clearInterval(interval);
        setLoaderProgress(100);
        setLoaderMessage('Ready!');
        timers.push(
          setTimeout(() => {
            setLoaderExiting(true);
            timers.push(setTimeout(() => setBootDone(true), 320));
          }, 150)
        );
      }
    }, 60);

    return () => {
      clearInterval(interval);
      timers.forEach(clearTimeout);
    };
  }, [bootDone]);

  // Synchronize subjects when standard changes
  useEffect(() => {
    const subjects = getCanonicalSubjectsForGrade(grade);
    setAvailableSubjects(subjects);
    const syncedSubject = subjects.includes(subject) ? subject : resolveCanonicalSubject(grade, subject);
    if (syncedSubject !== subject) {
      setSubject(syncedSubject);
    }

    // Fetch curriculum topics for active standard and subject
    api.getCurriculumTopics(grade, syncedSubject).then(res => {
      if (res && res.topics) {
        setCurriculumTopics(res.topics);
      }
    });
  }, [grade]);

  // Update curriculum when subject changes
  useEffect(() => {
    api.getCurriculumTopics(grade, subject).then(res => {
      if (res && res.topics) {
        setCurriculumTopics(res.topics);
      }
    });
  }, [subject]);

  const handleSelectGrade = (newGrade: number, newName?: string) => {
    setGrade(newGrade);
    if (newName !== undefined) {
      setStudentName(newName);
    }
    if (authUser) {
      const updatedProfile: VidyaUserProfile = {
        ...authUser,
        name: newName !== undefined && newName.trim() ? newName.trim() : authUser.name,
        selectedStandard: newGrade,
      };
      saveUserProfile(updatedProfile);
      setAuthUser(updatedProfile);
    }
    const validSubjs = getCanonicalSubjectsForGrade(newGrade);
    const nextSubject = validSubjs.includes(subject) ? subject : resolveCanonicalSubject(newGrade, subject);
    if (nextSubject !== subject) {
      setSubject(nextSubject);
    }
    const activeStdMatch = activeSession?.standard?.match(/\d+/);
    const activeStd = activeStdMatch ? parseInt(activeStdMatch[0], 10) : null;
    if (activeSession && activeStd !== newGrade && activeSession.messages?.length > 0) {
      handleStartNewConversation(nextSubject, newGrade);
    }
  };

  const handleSelectBook = (selectedGrade: number, selectedSubject: string) => {
    setGrade(selectedGrade);
    setSubject(resolveCanonicalSubject(selectedGrade, selectedSubject));
  };

  const handleSidebarSubjectChange = (newSubj: string) => {
    if (newSubj === subject) return;
    setSubject(newSubj);
    if (activeSession && activeSession.messages && activeSession.messages.length > 0) {
      handleStartNewConversation(newSubj, grade);
    }
  };

  useEffect(() => {
    setAvatarError(false);
  }, [authUser?.photoURL]);

  // High-yield topic shortcuts per grade tier
  const getRecentTopics = () => {
    if (grade <= 5) {
      return [
        'A Happy Child & Rhymes',
        'Shapes, Space & Fruit Addition',
        'Plants, Leaves & Nature (EVS)',
        'Three Little Pigs Story'
      ];
    }
    if (grade <= 8) {
      return [
        'Nutrition in Plants & Photosynthesis',
        'Mughal Empire: Shah Jahan & Architecture',
        'Linear Equations in One Variable',
        'Fibre to Fabric & Acids/Bases'
      ];
    }
    if (grade <= 10) {
      return [
        'Places of Cultural Heritage (Shah Jahan)',
        'Chemical Reactions & Balanced Equations',
        'Life Processes: Respiration & Heart',
        'Quadratic Equations & Board Derivations',
        'Ohm’s Law & Electric Circuits'
      ];
    }
    return [
      'Coulomb’s Law in Electrostatics',
      'Electrochemistry & Nernst Equation',
      'Continuity and Differentiability',
      'DNA Replication & Central Dogma',
      'Ray Optics & Wave Theory'
    ];
  };

  const handleSaveToNotebook = async (title: string, content: string, noteSubject: string) => {
    try {
      const studentId = `stu_${(studentName || 'student').toLowerCase().replace(/\s+/g, '_')}`;
      await api.createStudyNote({
        student_id: studentId,
        standard: grade,
        subject: noteSubject,
        title,
        content,
        tags: ['study_notes', 'swadhyay']
      });
    } catch (e) {
      console.warn('Auto-save note fallback:', e);
    }
  };

  const handleAskAiAboutImage = (image: ImageSearchResult, insertIntoActiveChat: boolean) => {
    const caption = `Here is a reference image of **${image.title || 'this topic'}** from *${image.source || 'web'}*.`;
    if (chatHistoryEngine) {
      if (!insertIntoActiveChat) {
        chatHistoryEngine.startNewConversation(`Standard ${grade}`, subject);
      }
      const updatedSession = chatHistoryEngine.addMessage(
        'assistant',
        caption,
        `Standard ${grade}`,
        subject,
        {
          image_url: image.image_url,
          images: [image],
          image_search_query: image.title,
          action_type: 'image_search',
        }
      );
      setChatSessions([...chatHistoryEngine.sessions]);
      setActiveSessionId(updatedSession.id);
      setActiveSession({ ...updatedSession });
    }
    setChatInitialPrompt(`Can you explain this image of "${image.title}" for GSEB Standard ${grade} ${subject}?`);
    setIsImageSearchModalOpen(false);
    setViewMode('chat');
  };

  const closeMobileSidebar = () => {
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      setIsSidebarOpen(false);
    }
  };

  // Route / State Guard 1: Checking saved session / Firebase auth state
  if (authLoading) {
    return (
      <LoadingScreen
        message={loaderMessage}
        progress={loaderProgress}
      />
    );
  }

  const loadingOverlay = !bootDone ? (
    <LoadingScreen
      message={loaderMessage}
      progress={loaderProgress}
      isExiting={loaderExiting}
    />
  ) : null;

  // Route / State Guard 2: Block Standard Selection & Dashboard until signed in
  if (!authUser) {
    return (
      <>
        <AuthScreen onAuthSuccess={handleAuthSuccess} />
        {loadingOverlay}
      </>
    );
  }

  // Route / State Guard 3: Unified Standard Selection screen (with Back button when switching mid-session)
  if (needsStandardSelection) {
    return (
      <>
        <StandardSelectionScreen
          user={authUser}
          currentGrade={grade}
          onSelectStandard={handleStandardScreenComplete}
          onSignOut={handleSignOut}
          onCancel={authUser.selectedStandard ? () => setNeedsStandardSelection(false) : undefined}
        />
        {loadingOverlay}
      </>
    );
  }

  return (
    <div className="h-screen h-[100dvh] w-full flex bg-[#FAF9F5] text-[#1F1E1D] overflow-hidden antialiased">
      
      {/* Mobile Drawer Backdrop */}
      {isSidebarOpen && (
        <div
          onClick={() => setIsSidebarOpen(false)}
          className="fixed inset-0 bg-[#1F1E1D]/40 backdrop-blur-xs z-40 md:hidden animate-fadeIn"
        />
      )}

      {/* 1. Claude-Style Minimalist Sidebar (Conversations, Active Standard, Profile) */}
      <aside
        className={`${
          isSidebarOpen
            ? 'w-[280px] max-w-[85vw] translate-x-0 overflow-visible'
            : 'w-0 -translate-x-full md:translate-x-0 overflow-hidden'
        } transition-all duration-300 ease-in-out bg-[#F3F1EC] border-r border-[#E5E3DC] flex flex-col justify-between fixed md:relative inset-y-0 left-0 z-50 md:z-40 flex-shrink-0 select-none shadow-xl md:shadow-none`}
      >
        <div className="w-[280px] max-w-[85vw] flex flex-col h-full">
          {/* Sidebar Top: Branding & Collapse */}
          <div className="px-4 py-3 border-b border-[#E5E3DC] flex items-center justify-between">
            <VidyAILogo size="sm" showText={true} />

            <button
              onClick={() => setIsSidebarOpen(false)}
              className="p-1.5 rounded-lg text-[#6B6862] hover:text-[#1F1E1D] hover:bg-[#EAE7DF] transition-colors"
              title="Collapse sidebar"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          </div>

          {/* Start New Conversation Button */}
          <div className="px-3 pt-2.5 pb-2">
            <button
              onClick={() => handleStartNewConversation()}
              className="w-full py-2 px-3 rounded-xl bg-white hover:bg-[#FAF9F5] text-[#1F1E1D] border border-[#E5E3DC] hover:border-[#C96442]/40 text-xs font-semibold flex items-center justify-between shadow-2xs transition-all group"
            >
              <span className="flex items-center gap-2">
                <Plus className="w-4 h-4 text-[#C96442]" />
                <span>New Conversation</span>
              </span>
              <span className="text-[10px] text-[#949088] font-mono group-hover:text-[#6B6862]">⌘K</span>
            </button>
          </div>

          {/* Middle Scrollable Section: Chat Settings, Recent Chats & Topic Shortcuts */}
          <div className="flex-1 min-h-0 overflow-y-auto px-3 py-1 space-y-4">
            {/* Chat Settings Section */}
            <div className="p-2.5 rounded-2xl bg-white border border-[#E5E3DC] shadow-2xs space-y-2">
              <div className="flex items-center justify-between px-0.5">
                <span className="text-[10px] font-bold text-[#949088] uppercase tracking-wider">
                  Chat Settings
                </span>
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" title="Active Session" />
              </div>

              {/* Standard & Subject Selectors */}
              <div className="grid grid-cols-5 gap-1.5">
                <div className="relative col-span-2">
                  <GraduationCap className="w-3 h-3 text-[#C96442] absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <select
                    aria-label="Standard"
                    value={grade}
                    onChange={(e) => handleSelectGrade(Number(e.target.value))}
                    className="w-full appearance-none pl-6 pr-5 py-1.5 rounded-xl bg-[#F3F1EC] hover:bg-[#EAE7DF] border border-[#E5E3DC] text-[11px] font-bold text-[#1F1E1D] cursor-pointer focus:outline-none focus:border-[#C96442]"
                    title="Switch GSEB Standard"
                  >
                    {Array.from({ length: 12 }, (_, idx) => idx + 1).map((std) => (
                      <option key={std} value={std}>
                        Std {std}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-3 h-3 text-[#949088] absolute right-1.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>

                <div className="relative col-span-3">
                  <select
                    aria-label="Subject"
                    value={subject}
                    onChange={(e) => handleSidebarSubjectChange(e.target.value)}
                    className="w-full appearance-none pl-2.5 pr-5 py-1.5 rounded-xl bg-[#F3F1EC] hover:bg-[#EAE7DF] border border-[#E5E3DC] text-[11px] font-bold text-[#1F1E1D] cursor-pointer focus:outline-none focus:border-[#C96442] truncate"
                    title="Select Subject"
                  >
                    {availableSubjects.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-3 h-3 text-[#949088] absolute right-1.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>

              {/* Socratic Toggle */}
              <button
                type="button"
                onClick={() => setSocraticMode((prev) => !prev)}
                className={`w-full px-2.5 py-1.5 rounded-xl text-[11px] font-semibold border transition-all flex items-center justify-between gap-1.5 ${
                  socraticMode
                    ? 'bg-[#C96442]/10 border-[#C96442]/30 text-[#C96442]'
                    : 'bg-[#FAF9F5] border-[#E5E3DC] text-[#6B6862] hover:bg-[#F3F1EC]'
                }`}
                title="Toggle guided Socratic hints vs direct answers"
              >
                <span className="flex items-center gap-1.5">
                  <Lightbulb className="w-3.5 h-3.5" />
                  <span>Socratic: {socraticMode ? 'ON' : 'OFF'}</span>
                </span>
                <span
                  className={`w-2 h-2 rounded-full ${
                    socraticMode ? 'bg-[#C96442]' : 'bg-[#C7C3BA]'
                  }`}
                />
              </button>

              {/* Formulas & Scratchpad */}
              <button
                type="button"
                onClick={() => {
                  if (viewMode !== 'chat') {
                    setViewMode('chat');
                    setIsFormulaDrawerOpen(true);
                  } else {
                    setIsFormulaDrawerOpen((prev) => !prev);
                  }
                  closeMobileSidebar();
                }}
                className={`w-full px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition-all flex items-center gap-1.5 ${
                  isFormulaDrawerOpen && viewMode === 'chat'
                    ? 'bg-[#C96442] border-[#C96442] text-white shadow-xs'
                    : 'bg-[#FAF9F5] hover:bg-[#F3F1EC] border-[#E5E3DC] text-[#1F1E1D]'
                }`}
                title="Open Formulas, Scratchpad & Board Tips"
              >
                <Calculator className="w-3.5 h-3.5" />
                <span>Formulas & Scratchpad</span>
              </button>

              {/* Image Search Button */}
              <button
                type="button"
                onClick={() => {
                  if (viewMode === 'chat') {
                    setIsImageSearchModalOpen(true);
                  } else {
                    setViewMode('image_search');
                  }
                  closeMobileSidebar();
                }}
                className={`w-full px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition-all flex items-center gap-1.5 ${
                  viewMode === 'image_search' || isImageSearchModalOpen
                    ? 'bg-[#C96442] border-[#C96442] text-white shadow-xs'
                    : 'bg-[#FAF9F5] hover:bg-[#F3F1EC] border-[#E5E3DC] text-[#1F1E1D]'
                }`}
                title="Search real educational photos & labeled diagrams"
              >
                <Search className="w-3.5 h-3.5" />
                <span>Image Search</span>
              </button>

              {/* Expandable Tools Dropdown */}
              <div className="space-y-1">
                <button
                  type="button"
                  onClick={() => setIsSidebarToolsOpen((prev) => !prev)}
                  className="w-full px-2.5 py-1.5 rounded-xl bg-[#FAF9F5] hover:bg-[#F3F1EC] border border-[#E5E3DC] text-[#1F1E1D] text-[11px] font-bold flex items-center justify-between transition-colors"
                  title="Open Study Tools"
                  aria-expanded={isSidebarToolsOpen}
                >
                  <span className="flex items-center gap-1.5">
                    <SlidersHorizontal className="w-3.5 h-3.5 text-[#C96442]" />
                    <span>Tools</span>
                  </span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-[#949088] transition-transform duration-200 ${
                      isSidebarToolsOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {isSidebarToolsOpen && (
                  <div className="p-1 rounded-xl bg-[#FAF9F5] border border-[#E5E3DC] space-y-0.5 animate-fadeIn">
                    <button
                      type="button"
                      onClick={() => {
                        setIsSidebarToolsOpen(false);
                        setIsDoubtOpen(true);
                        closeMobileSidebar();
                      }}
                      className="w-full px-2.5 py-1.5 rounded-lg hover:bg-white text-left text-[11px] font-semibold text-[#1F1E1D] flex items-center gap-2 transition-colors"
                    >
                      <Camera className="w-3.5 h-3.5 text-rose-600" />
                      <span>Doubt Photo Scanner</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsSidebarToolsOpen(false);
                        setIsWhiteboardOpen(true);
                        closeMobileSidebar();
                      }}
                      className="w-full px-2.5 py-1.5 rounded-lg hover:bg-white text-left text-[11px] font-semibold text-[#1F1E1D] flex items-center gap-2 transition-colors"
                    >
                      <PenTool className="w-3.5 h-3.5 text-cyan-600" />
                      <span>Drawing Whiteboard</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsSidebarToolsOpen(false);
                        setIsFlashcardsOpen(true);
                        closeMobileSidebar();
                      }}
                      className="w-full px-2.5 py-1.5 rounded-lg hover:bg-white text-left text-[11px] font-semibold text-[#1F1E1D] flex items-center gap-2 transition-colors"
                    >
                      <Layers className="w-3.5 h-3.5 text-indigo-600" />
                      <span>Revision Flashcards</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsSidebarToolsOpen(false);
                        setIsHintBarOpen(true);
                        closeMobileSidebar();
                      }}
                      className="w-full px-2.5 py-1.5 rounded-lg hover:bg-white text-left text-[11px] font-semibold text-[#1F1E1D] flex items-center gap-2 transition-colors"
                    >
                      <Lightbulb className="w-3.5 h-3.5 text-amber-600" />
                      <span>3-Stage Hint Helper</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsSidebarToolsOpen(false);
                        setViewMode('books');
                        closeMobileSidebar();
                      }}
                      className="w-full px-2.5 py-1.5 rounded-lg hover:bg-white text-left text-[11px] font-semibold text-[#1F1E1D] flex items-center gap-2 transition-colors"
                    >
                      <BookOpen className="w-3.5 h-3.5 text-[#C96442]" />
                      <span>Books & Exercises</span>
                    </button>
                    {activeSession && activeSession.messages && activeSession.messages.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setIsSidebarToolsOpen(false);
                          handleStartNewConversation();
                        }}
                        className="w-full px-2.5 py-1.5 rounded-lg hover:bg-rose-50 text-left text-[11px] font-semibold text-rose-700 flex items-center gap-2 border-t border-[#E5E3DC] mt-1 pt-1.5 transition-colors"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Clear Conversation</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
            
            {/* Chat History List */}
            <div className="space-y-1.5">
              <div className="px-2 flex items-center justify-between">
                <span className="text-[10px] font-bold text-[#949088] uppercase tracking-wider flex items-center gap-1.5">
                  <History className="w-3 h-3 text-[#C96442]" />
                  <span>Recent Chats</span>
                  {chatSessions.length > 0 && (
                    <span className="text-[9px] bg-[#EAE7DF] text-[#6B6862] px-1.5 py-0.2 rounded-full font-bold">
                      {chatSessions.length}
                    </span>
                  )}
                </span>
                {chatSessions.length > 0 && (
                  <button
                    id="clearAllHistoryBtn"
                    onClick={handleClearAllHistory}
                    className="text-[10px] text-[#949088] hover:text-rose-600 font-semibold transition-colors flex items-center gap-0.5 cursor-pointer"
                    title="Clear all chat history"
                  >
                    <Trash2 className="w-2.5 h-2.5" />
                    <span>Clear</span>
                  </button>
                )}
              </div>

              {chatSessions.length === 0 ? (
                <div className="px-3 py-2.5 text-[11px] text-[#9E9488] bg-white rounded-xl border border-dashed border-[#E5E3DC]">
                  No past conversations yet.
                </div>
              ) : (
                <div id="chatHistoryList" className="space-y-1">
                  {chatSessions.map(session => {
                    const isActive = session.id === activeSessionId && viewMode === 'chat';
                    return (
                      <div
                        key={session.id}
                        data-id={session.id}
                        onClick={() => handleSelectSession(session.id)}
                        className={`history-item group w-full py-1.5 px-2.5 rounded-xl text-left cursor-pointer transition-all flex items-center justify-between gap-1.5 ${
                          isActive
                            ? 'active bg-white text-[#1F1E1D] border border-[#E5E3DC] shadow-2xs font-bold'
                            : 'text-[#6B6862] hover:text-[#1F1E1D] hover:bg-[#EAE7DF]'
                        }`}
                      >
                        <div className="history-item-left overflow-hidden flex-1 min-w-0">
                          <span className="history-title text-xs font-semibold truncate block leading-tight">
                            {session.title || 'New Conversation'}
                          </span>
                          <span className="history-meta text-[10px] text-[#949088] font-normal truncate block mt-0.5">
                            {session.standard} • {session.subject}
                          </span>
                        </div>
                        <button
                          data-delete-id={session.id}
                          onClick={(e) => handleDeleteSession(session.id, e)}
                          className="delete-chat-btn opacity-0 group-hover:opacity-100 p-1 rounded-md text-[#949088] hover:text-rose-600 hover:bg-[#F3F1EC] transition-all flex-shrink-0"
                          title="Delete chat"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* High-Yield GSEB Topic Shortcuts */}
            <div className="space-y-1 pt-2 border-t border-[#E5E3DC]/70">
              <p className="px-2 text-[10px] font-bold text-[#949088] uppercase tracking-wider mb-1">
                Standard {grade} Topics
              </p>
              {getRecentTopics().map((t, idx) => (
                <button
                  key={idx}
                  onClick={() => {
                    setChatInitialPrompt(`Explain ${t} for GSEB Standard ${grade} ${subject} with key concepts and exam pointers.`);
                    setViewMode('chat');
                    closeMobileSidebar();
                  }}
                  className="w-full text-left py-1.5 px-2.5 rounded-xl text-xs text-[#6B6862] hover:text-[#1F1E1D] hover:bg-[#EAE7DF] transition-colors truncate block"
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          {/* Sidebar Bottom: Pinned Account & Plan Controls */}
          <div className="flex-shrink-0 p-3 border-t border-[#E5E3DC] bg-[#EFECE5]/90 space-y-2">
            {!isPro ? (
              <button
                type="button"
                onClick={() => {
                  handleOpenUpgrade();
                  closeMobileSidebar();
                }}
                className="w-full py-2 px-3 rounded-xl bg-gradient-to-r from-[#C96442] to-[#D97706] hover:opacity-95 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm transition-all"
                title="Upgrade to VidyAI Pro"
              >
                <Crown className="w-3.5 h-3.5" />
                <span>Upgrade</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  handleOpenUpgrade();
                  closeMobileSidebar();
                }}
                className="w-full py-1.5 px-3 rounded-xl bg-amber-100/80 border border-amber-300/70 text-amber-900 text-[11px] font-bold flex items-center justify-center gap-1.5"
                title="VidyAI Pro Active"
              >
                <Crown className="w-3.5 h-3.5 text-amber-600" />
                <span>VidyAI Pro Active</span>
              </button>
            )}

            {/* User Profile Badge (Class + Name) */}
            <div
              className="flex items-center justify-between gap-2 p-2 rounded-xl bg-white border border-[#E5E3DC] shadow-2xs"
              title={authUser.email || (authUser.isGuest ? 'Guest Session' : authUser.name)}
            >
              <div className="flex items-center gap-2 min-w-0">
                {settings.avatar.type === 'photo' && settings.avatar.photoDataUrl ? (
                  <img
                    src={settings.avatar.photoDataUrl}
                    alt={authUser.name}
                    className="w-7 h-7 rounded-full object-cover border border-[#E5E3DC] shrink-0"
                  />
                ) : settings.avatar.type === 'emoji' && settings.avatar.emoji ? (
                  <div className="w-7 h-7 rounded-full bg-[#FBF0EB] border border-[#C96442]/30 flex items-center justify-center text-sm shrink-0">
                    {settings.avatar.emoji}
                  </div>
                ) : authUser.photoURL && !avatarError ? (
                  <img
                    src={authUser.photoURL}
                    alt={authUser.name}
                    onError={() => setAvatarError(true)}
                    className="w-7 h-7 rounded-full object-cover border border-[#E5E3DC] shrink-0"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="w-7 h-7 rounded-full bg-[#C96442] text-white flex items-center justify-center text-[11px] font-bold shrink-0">
                    {(studentName || authUser.name || `S${grade}`)
                      .split(' ')
                      .filter(Boolean)
                      .slice(0, 2)
                      .map((part) => part[0].toUpperCase())
                      .join('')}
                  </div>
                )}
                <div className="min-w-0 leading-tight">
                  <p className="text-xs font-bold text-[#1F1E1D] truncate">
                    {studentName || authUser.name || 'GSEB Student'}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setNeedsStandardSelection(true);
                      closeMobileSidebar();
                    }}
                    className="mt-0.5 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-[#FBF0EB] hover:bg-[#F5E6DF] text-[#C96442] border border-[#C96442]/20 text-[10px] font-bold transition-colors"
                    title="Switch Standard (Class 1–12)"
                  >
                    <GraduationCap className="w-2.5 h-2.5" />
                    <span>Class {grade}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Settings Gear Button & Floating Popover Menu */}
            <SettingsMenu
              isOpen={isSettingsOpen}
              onToggle={() => setIsSettingsOpen((prev) => !prev)}
              onClose={() => setIsSettingsOpen(false)}
              settings={settings}
              isPro={isPro}
              onThemeChange={handleThemeChange}
              onToggleDeveloperMode={() =>
                handleUpdateSettings({ developerMode: !settings.developerMode })
              }
              onOpenModal={(modal) => {
                setActiveSettingsModal(modal);
                closeMobileSidebar();
              }}
              onOpenUpgrade={() => {
                handleOpenUpgrade();
                closeMobileSidebar();
              }}
            />

            {/* Sign Out Button */}
            <button
              type="button"
              onClick={() => {
                closeMobileSidebar();
                handleSignOut();
              }}
              className="w-full py-1.5 px-3 rounded-xl bg-white hover:bg-rose-50 text-[#6B6862] hover:text-rose-700 border border-[#E5E3DC] hover:border-rose-200 text-xs font-bold flex items-center justify-center gap-1.5 transition-all shadow-2xs active:scale-95"
              title="Sign Out"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </aside>

      {/* 2. Main Canvas */}
      <div className="flex-1 flex flex-col h-full min-h-0 overflow-hidden relative">
        
        {/* Minimal Top Navigation Header (Primary Tabs Only) */}
        <header className="flex-shrink-0 bg-white border-b border-[#E5E3DC] px-2.5 sm:px-4 py-2 flex items-center gap-1 sm:gap-1.5 overflow-x-auto z-30 shadow-2xs">
          <button
            type="button"
            onClick={() => setIsSidebarOpen((prev) => !prev)}
            className={`px-2.5 py-1.5 rounded-xl text-[11px] sm:text-xs font-bold transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 border ${
              isSidebarOpen
                ? 'bg-[#F3F1EC] text-[#1F1E1D] border-[#D7D3C9]'
                : 'bg-[#FAF9F5] text-[#6B6862] hover:bg-[#F3F1EC] hover:text-[#1F1E1D] border-[#E5E3DC]'
            }`}
            title={isSidebarOpen ? 'Hide Chats sidebar' : 'Open Chats sidebar'}
            aria-expanded={isSidebarOpen}
          >
            {isSidebarOpen ? (
              <PanelLeftClose className="w-3.5 h-3.5 text-[#C96442]" />
            ) : (
              <PanelLeftOpen className="w-3.5 h-3.5" />
            )}
            <span>Chats</span>
          </button>

          <button
            type="button"
            onClick={() => setViewMode('chat')}
            className={`px-2.5 py-1.5 rounded-xl text-[11px] sm:text-xs font-bold transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              viewMode === 'chat'
                ? 'bg-[#C96442] text-white shadow-2xs'
                : 'bg-[#FAF9F5] text-[#6B6862] hover:bg-[#F3F1EC] border border-[#E5E3DC]'
            }`}
            title="AI Tutor Classroom"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>AI Tutor</span>
          </button>

          <button
            type="button"
            onClick={() => setViewMode('books')}
            className={`px-2.5 py-1.5 rounded-xl text-[11px] sm:text-xs font-bold transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              viewMode === 'books'
                ? 'bg-[#C96442] text-white shadow-2xs'
                : 'bg-[#FAF9F5] text-[#6B6862] hover:bg-[#F3F1EC] border border-[#E5E3DC]'
            }`}
            title="Textbooks, Solved Swadhyay PDFs & Homework Solver"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Books</span>
          </button>

          <button
            type="button"
            onClick={() => setViewMode('dashboard')}
            className={`px-2.5 py-1.5 rounded-xl text-[11px] sm:text-xs font-bold transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              viewMode === 'dashboard'
                ? 'bg-[#C96442] text-white shadow-2xs'
                : 'bg-[#FAF9F5] text-[#6B6862] hover:bg-[#F3F1EC] border border-[#E5E3DC]'
            }`}
            title="Student Progress Dashboard"
          >
            <BarChart3 className="w-3.5 h-3.5" />
            <span>Dashboard</span>
          </button>

          <button
            type="button"
            onClick={() => setViewMode('notebook')}
            className={`px-2.5 py-1.5 rounded-xl text-[11px] sm:text-xs font-bold transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              viewMode === 'notebook'
                ? 'bg-[#C96442] text-white shadow-2xs'
                : 'bg-[#FAF9F5] text-[#6B6862] hover:bg-[#F3F1EC] border border-[#E5E3DC]'
            }`}
            title="Study Notebook"
          >
            <Bookmark className="w-3.5 h-3.5" />
            <span>Notebook</span>
          </button>

          <button
            type="button"
            onClick={() => setViewMode('papers')}
            className={`px-2.5 py-1.5 rounded-xl text-[11px] sm:text-xs font-bold transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              viewMode === 'papers'
                ? 'bg-[#C96442] text-white shadow-2xs'
                : 'bg-[#FAF9F5] text-[#6B6862] hover:bg-[#F3F1EC] border border-[#E5E3DC]'
            }`}
            title="GSEB Past Papers & Blueprints"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Papers</span>
          </button>

          <button
            type="button"
            onClick={() => setViewMode('test_center')}
            className={`px-2.5 py-1.5 rounded-xl text-[11px] sm:text-xs font-bold transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              viewMode === 'test_center'
                ? 'bg-[#C96442] text-white shadow-2xs'
                : 'bg-[#FAF9F5] text-[#6B6862] hover:bg-[#F3F1EC] border border-[#E5E3DC]'
            }`}
            title="Practice Quizzes & Timed Mock Exams"
          >
            <Award className="w-3.5 h-3.5" />
            <span>Tests</span>
          </button>

          <button
            type="button"
            onClick={() => setViewMode('image_search')}
            className={`px-2.5 py-1.5 rounded-xl text-[11px] sm:text-xs font-bold transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              viewMode === 'image_search'
                ? 'bg-[#C96442] text-white shadow-2xs'
                : 'bg-[#FAF9F5] text-[#6B6862] hover:bg-[#F3F1EC] border border-[#E5E3DC]'
            }`}
            title="Image Search — Real Google Images & labeled diagrams"
          >
            <Search className="w-3.5 h-3.5" />
            <span>Image Search</span>
          </button>
        </header>

        {/* Content Switcher */}
        {viewMode === 'chat' && (
          <ChatWrapper
            initialGrade={grade}
            initialSubject={subject}
            initialLanguage={language}
            initialSocratic={socraticMode}
            initialPrompt={chatInitialPrompt}
            studentName={studentName}
            activeSession={activeSession}
            onSaveMessage={handleSaveChatMessage}
            onNewSession={handleStartNewConversation}
            onGradeChange={handleSelectGrade}
            onSubjectChange={setSubject}
            onOpenDoubtUpload={() => setIsDoubtOpen(true)}
            onOpenHintBar={() => setIsHintBarOpen(true)}
            onOpenImageSearch={() => setIsImageSearchModalOpen(true)}
            onOpenWhiteboard={() => setIsWhiteboardOpen(true)}
            onOpenFlashcards={() => setIsFlashcardsOpen(true)}
            onOpenBooks={() => setViewMode('books')}
            onSaveNote={handleSaveToNotebook}
            onOpenGradeModal={() => setNeedsStandardSelection(true)}
            isFormulaDrawerOpen={isFormulaDrawerOpen}
            onToggleFormulaDrawer={setIsFormulaDrawerOpen}
            isPro={isPro}
            onOpenUpgrade={handleOpenUpgrade}
            personalPreferences={settings.personalIntelligence}
            enableImageSearch={settings.browserSettings.enableImageSearchInChat}
            developerMode={settings.developerMode}
            avatar={settings.avatar}
            focusInputSignal={focusInputSignal}
          />
        )}

        {viewMode === 'books' && (
          <BooksAndSwadhyayHub
            grade={grade}
            subject={subject}
            studentName={studentName}
            onSelectBook={handleSelectBook}
            onNavigateToChat={navigateToChatScoped}
            onSaveToNotebook={handleSaveToNotebook}
            onOpenGradeModal={() => setNeedsStandardSelection(true)}
          />
        )}

        {viewMode === 'dashboard' && (
          <StudentDashboard
            grade={grade}
            studentName={studentName}
            onNavigateToChat={navigateToChatScoped}
            onOpenNotebook={() => setViewMode('notebook')}
            onOpenQuiz={(_topic, sub) => {
              if (sub) setSubject(resolveCanonicalSubject(grade, sub));
              setViewMode('test_center');
            }}
            onOpenPapers={() => setViewMode('papers')}
            onGradeChange={(g) => handleSelectGrade(g)}
          />
        )}

        {viewMode === 'notebook' && (
          <StudyNotebook
            grade={grade}
            studentName={studentName}
            onNavigateToChat={navigateToChatScoped}
          />
        )}

        {viewMode === 'papers' && (
          <GsebPapersHub
            grade={grade}
            onNavigateToChat={navigateToChatScoped}
          />
        )}

        {viewMode === 'test_center' && (
          <TestCenter
            grade={grade}
            subject={subject}
            studentName={studentName}
            onNavigateToChat={navigateToChatScoped}
            onOpenNotebook={() => setViewMode('notebook')}
            onOpenFlashcards={() => setIsFlashcardsOpen(true)}
            onOpenDashboard={() => setViewMode('dashboard')}
          />
        )}

        {viewMode === 'image_search' && (
          <ImageSearch
            grade={grade}
            subject={subject}
            mode="page"
            onAskAiAboutImage={handleAskAiAboutImage}
          />
        )}

        {/* 3. Persistent Global Bottom Bar */}
        <footer className="flex-shrink-0 bg-[#F3F1EC] border-t border-[#E5E3DC] px-3 sm:px-5 py-2 flex items-center justify-between text-[11px] text-[#6B6862] z-30 select-none shadow-2xs">
          {/* Left: Server Status */}
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-800 border border-emerald-500/20 text-[10px] font-bold">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              <span>Live Public Servers</span>
            </span>
            <span className="hidden sm:inline text-[#8C827A] text-[11px]">
              • GSEB English Medium (Std 1–12)
            </span>
          </div>

          {/* Center: Coded & Crafted by Soham */}
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#1F1E1D]">
            <Code2 className="w-3.5 h-3.5 text-[#C96442]" />
            <span className="text-[#6B6862]">Coded & crafted with</span>
            <Heart className="w-3 h-3 text-rose-500 fill-rose-500 inline-block animate-pulse" />
            <span>by <strong className="text-[#C96442] font-bold tracking-tight">Soham</strong></span>
          </div>

          {/* Right: Engine Badge */}
          <div className="flex items-center gap-2 text-[10px] text-[#8C827A]">
            <span className="hidden md:inline">VidyAI Engine & GSSTB RAG</span>
            <span className="px-1.5 py-0.5 rounded bg-white border border-[#E5E3DC] font-mono font-bold text-[#6B6862] shadow-2xs">
              v2.5 PROD
            </span>
          </div>
        </footer>
      </div>

      {loadingOverlay}

      {/* Study Tool Modals */}
      <DoubtPhotoUpload
        isOpen={isDoubtOpen}
        onClose={() => setIsDoubtOpen(false)}
        grade={grade}
        subject={subject}
        language={language}
        socraticMode={socraticMode}
      />

      <SocraticHintBar
        isOpen={isHintBarOpen}
        onClose={() => setIsHintBarOpen(false)}
        grade={grade}
        subject={subject}
        language={language}
      />

      <WhiteboardModal
        isOpen={isWhiteboardOpen}
        onClose={() => setIsWhiteboardOpen(false)}
        grade={grade}
        subject={subject}
      />

      <FlashcardsModal
        isOpen={isFlashcardsOpen}
        onClose={() => setIsFlashcardsOpen(false)}
        grade={grade}
        subject={subject}
      />

      <ImageSearchModal
        isOpen={isImageSearchModalOpen}
        onClose={() => setIsImageSearchModalOpen(false)}
        grade={grade}
        subject={subject}
        onAskAiAboutImage={handleAskAiAboutImage}
      />

      <UpgradeProModal
        isOpen={isUpgradeModalOpen}
        onClose={() => {
          setIsUpgradeModalOpen(false);
          setUpgradeLockedModel(undefined);
        }}
        user={authUser}
        subscription={subscription}
        lockedModelName={upgradeLockedModel}
        onSubscriptionUpdated={handleSubscriptionUpdated}
        onRequireSignIn={handleSignOut}
      />

      <SettingsModals
        activeModal={activeSettingsModal}
        onClose={() => setActiveSettingsModal(null)}
        settings={settings}
        onUpdateSettings={handleUpdateSettings}
        user={authUser}
        grade={grade}
        subject={subject}
        subscription={subscription}
        isPro={isPro}
        activeSession={activeSession}
        onGradeChange={(g) => handleSelectGrade(g)}
        onSocraticDefaultChange={(val) => setSocraticMode(val)}
        onOpenUpgrade={() => handleOpenUpgrade()}
        onSubscriptionUpdated={handleSubscriptionUpdated}
      />

    </div>
  );
}
