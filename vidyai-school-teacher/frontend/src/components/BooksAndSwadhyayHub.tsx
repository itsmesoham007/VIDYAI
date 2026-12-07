'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  BookCheck,
  Sparkles,
  Search,
  ChevronRight,
  MessageSquare,
  GraduationCap,
  RefreshCw,
  CheckCircle2,
  FileText,
  AlertCircle,
} from 'lucide-react';
import { api, GsebBook } from '@/lib/api';
import { ExerciseZone } from '@/components/ExerciseZone';

type HubTab = 'library' | 'swadhyay' | 'solver';

interface BooksAndSwadhyayHubProps {
  grade: number;
  subject: string;
  studentName?: string;
  onSelectBook: (grade: number, subject: string) => void;
  onNavigateToChat: (prompt: string, targetSubject?: string, targetGrade?: number) => void;
  onSaveToNotebook?: (title: string, content: string, subject: string) => void;
  onOpenGradeModal?: () => void;
}

export const BooksAndSwadhyayHub: React.FC<BooksAndSwadhyayHubProps> = ({
  grade,
  subject,
  studentName,
  onSelectBook,
  onNavigateToChat,
  onSaveToNotebook,
  onOpenGradeModal,
}) => {
  const [activeTab, setActiveTab] = useState<HubTab>('library');
  const [exerciseSubject, setExerciseSubject] = useState<string>(subject);

  // Textbooks library state
  const [books, setBooks] = useState<GsebBook[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isDownloading, setIsDownloading] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedSubjectFilter, setSelectedSubjectFilter] = useState<string>('ALL');
  const [expandedBook, setExpandedBook] = useState<string | null>(null);

  useEffect(() => {
    setExerciseSubject(subject);
  }, [subject]);

  const fetchBooks = async (targetGrade: number) => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const data = await api.getGsebBooks(targetGrade);
      if (data.error) {
        setLoadError(data.error);
      }
      const loaded = Array.isArray(data.books) ? data.books : [];
      setBooks(loaded);
      setExpandedBook(loaded.length > 0 ? loaded[0].filename : null);
      setSelectedSubjectFilter('ALL');
    } catch {
      setLoadError('Unable to reach the textbooks service. Please try again.');
      setBooks([]);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchBooks(grade);
  }, [grade]);

  const handleReindexBooks = async () => {
    setIsDownloading(true);
    try {
      await api.downloadGsebBooks();
      await fetchBooks(grade);
    } catch {
      setLoadError('Could not re-index textbooks right now.');
    } finally {
      setIsDownloading(false);
    }
  };

  const availableSubjects = useMemo(() => {
    const unique = Array.from(new Set(books.map((b) => b.subject).filter(Boolean)));
    return ['ALL', ...unique];
  }, [books]);

  const filteredBooks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return books.filter((book) => {
      if (selectedSubjectFilter !== 'ALL' && book.subject !== selectedSubjectFilter) {
        return false;
      }
      if (!q) return true;
      const inBook =
        book.book_title?.toLowerCase().includes(q) ||
        book.subject?.toLowerCase().includes(q) ||
        book.stream?.toLowerCase().includes(q);
      const inChapters = book.chapters?.some(
        (ch) =>
          ch.title?.toLowerCase().includes(q) ||
          ch.concepts?.toLowerCase().includes(q) ||
          String(ch.no).includes(q)
      );
      return Boolean(inBook || inChapters);
    });
  }, [books, searchQuery, selectedSubjectFilter]);

  const totalChapters = useMemo(
    () => books.reduce((sum, b) => sum + (b.chapter_count || b.chapters?.length || 0), 0),
    [books]
  );

  const openSolvedSwadhyay = (bookSubject: string) => {
    setExerciseSubject(bookSubject);
    onSelectBook(grade, bookSubject);
    setActiveTab('swadhyay');
  };

  const askTutorAboutBook = (book: GsebBook, chapterNo?: number, chapterTitle?: string) => {
    const prompt = chapterTitle
      ? `Teach me Standard ${grade} ${book.subject} — Chapter ${chapterNo}: ${chapterTitle}. Start with core concepts and 1 solved example.`
      : `Let's study Standard ${grade} ${book.subject} (${book.book_title}). Give me a quick chapter roadmap and start with Chapter 1.`;
    onNavigateToChat(prompt, book.subject, grade);
  };

  return (
    <div className="flex-1 flex flex-col h-full min-h-0 bg-[#FAF9F5] text-[#1F1E1D] overflow-hidden">
      {/* Unified Header Bar */}
      <header className="flex-shrink-0 bg-white border-b border-[#E5E3DC] px-4 md:px-6 py-3 z-10">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Left: Clean Hub Title */}
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#FBF0EB] border border-[#C96442]/20 flex items-center justify-center text-[#C96442] flex-shrink-0">
              <BookOpen className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-base font-bold text-[#1F1E1D] tracking-tight">
                  Books &amp; Swadhyay
                </h1>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#F3F1EC] border border-[#E5E3DC] text-[#6B6862]">
                  Std {grade} • GSEB English Medium
                </span>
              </div>
              <p className="text-xs text-[#6B6862]">
                Browse textbooks, read solved chapter Swadhyay PDFs, or solve custom homework questions.
              </p>
            </div>
          </div>

          {/* Right: 3 Clean Mode Tabs + Switch Standard */}
          <div className="flex items-center gap-2 flex-wrap">
            <div className="bg-[#F3F1EC] p-1 rounded-xl border border-[#E5E3DC] flex items-center">
              <button
                onClick={() => setActiveTab('library')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 ${
                  activeTab === 'library'
                    ? 'bg-white text-[#C96442] shadow-2xs border border-[#E5E3DC]/60'
                    : 'text-[#6B6862] hover:text-[#1F1E1D]'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>Textbooks Library</span>
              </button>

              <button
                onClick={() => setActiveTab('swadhyay')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 ${
                  activeTab === 'swadhyay'
                    ? 'bg-white text-[#C96442] shadow-2xs border border-[#E5E3DC]/60'
                    : 'text-[#6B6862] hover:text-[#1F1E1D]'
                }`}
              >
                <BookCheck className="w-3.5 h-3.5" />
                <span>Solved PDFs (Swadhyay)</span>
              </button>

              <button
                onClick={() => setActiveTab('solver')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 ${
                  activeTab === 'solver'
                    ? 'bg-[#C96442] text-white shadow-2xs'
                    : 'text-[#6B6862] hover:text-[#1F1E1D]'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Homework Solver</span>
              </button>
            </div>

            {onOpenGradeModal && (
              <button
                onClick={onOpenGradeModal}
                className="px-2.5 py-1.5 rounded-xl bg-[#FAF9F5] hover:bg-[#F3F1EC] border border-[#E5E3DC] text-xs font-semibold text-[#1F1E1D] flex items-center gap-1.5 transition-colors"
                title="Switch GSEB Standard"
              >
                <GraduationCap className="w-3.5 h-3.5 text-[#C96442]" />
                <span>Std {grade}</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Active Tab Content */}
      {activeTab === 'library' ? (
        <div className="flex-1 overflow-y-auto px-4 md:px-6 py-5">
          <div className="max-w-6xl mx-auto space-y-4">
            {/* Search & Subject Filter Strip */}
            <div className="bg-white rounded-2xl border border-[#E5E3DC] p-3.5 space-y-3 shadow-2xs">
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-[#949088] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={`Search Standard ${grade} books, chapters, or concepts...`}
                    className="w-full pl-9 pr-3 py-2 text-xs bg-[#FAF9F5] border border-[#E5E3DC] rounded-xl text-[#1F1E1D] placeholder:text-[#949088] focus:outline-none focus:border-[#C96442]"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-[#6B6862] font-medium px-2.5 py-1.5 rounded-lg bg-[#FAF9F5] border border-[#E5E3DC] whitespace-nowrap">
                    {books.length} Books • {totalChapters} Chapters
                  </span>
                  <button
                    onClick={handleReindexBooks}
                    disabled={isDownloading}
                    className="px-3 py-2 rounded-xl bg-[#FAF9F5] hover:bg-[#F3F1EC] border border-[#E5E3DC] text-xs font-semibold text-[#1F1E1D] flex items-center gap-1.5 transition-colors disabled:opacity-50"
                    title="Refresh official GSSTB textbook index"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 text-[#C96442] ${isDownloading ? 'animate-spin' : ''}`} />
                    <span>{isDownloading ? 'Indexing...' : 'Refresh Index'}</span>
                  </button>
                </div>
              </div>

              {availableSubjects.length > 1 && (
                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-none">
                  {availableSubjects.map((sub) => {
                    const active = selectedSubjectFilter === sub;
                    return (
                      <button
                        key={sub}
                        onClick={() => setSelectedSubjectFilter(sub)}
                        className={`px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap transition-colors border ${
                          active
                            ? 'bg-[#C96442] border-[#C96442] text-white'
                            : 'bg-[#FAF9F5] border-[#E5E3DC] text-[#6B6862] hover:bg-[#F3F1EC] hover:text-[#1F1E1D]'
                        }`}
                      >
                        {sub === 'ALL' ? `All Subjects (${books.length})` : sub}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Book Cards */}
            {isLoading ? (
              <div className="bg-white rounded-2xl border border-[#E5E3DC] p-12 text-center">
                <div className="w-8 h-8 border-2 border-[#C96442]/30 border-t-[#C96442] rounded-full animate-spin mx-auto mb-3" />
                <p className="text-xs font-medium text-[#6B6862]">
                  Loading GSEB Standard {grade} textbooks...
                </p>
              </div>
            ) : loadError && filteredBooks.length === 0 ? (
              <div className="bg-white rounded-2xl border border-[#E5E3DC] p-10 text-center space-y-3">
                <AlertCircle className="w-8 h-8 text-[#C96442] mx-auto" />
                <p className="text-sm font-semibold text-[#1F1E1D]">{loadError}</p>
                <div className="flex items-center justify-center gap-2">
                  <button
                    onClick={() => fetchBooks(grade)}
                    className="px-4 py-2 rounded-xl bg-[#C96442] text-white text-xs font-semibold hover:bg-[#B25435] transition-colors"
                  >
                    Retry Loading
                  </button>
                  <button
                    onClick={() => setActiveTab('swadhyay')}
                    className="px-4 py-2 rounded-xl bg-[#FAF9F5] border border-[#E5E3DC] text-[#1F1E1D] text-xs font-semibold hover:bg-[#F3F1EC] transition-colors"
                  >
                    Open Solved Swadhyay
                  </button>
                </div>
              </div>
            ) : filteredBooks.length === 0 ? (
              <div className="bg-white rounded-2xl border border-[#E5E3DC] p-10 text-center space-y-3">
                <p className="text-sm font-semibold text-[#1F1E1D]">
                  No textbooks found for this filter in Standard {grade}.
                </p>
                <p className="text-xs text-[#6B6862]">
                  You can reset your filters or jump directly to Solved Swadhyay &amp; Homework Solver.
                </p>
                <div className="flex items-center justify-center gap-2 pt-1 flex-wrap">
                  {(searchQuery || selectedSubjectFilter !== 'ALL') && (
                    <button
                      onClick={() => {
                        setSearchQuery('');
                        setSelectedSubjectFilter('ALL');
                      }}
                      className="px-4 py-2 rounded-xl bg-[#C96442] text-white text-xs font-semibold hover:bg-[#B25435] transition-colors"
                    >
                      Reset Filters
                    </button>
                  )}
                  <button
                    onClick={() => setActiveTab('swadhyay')}
                    className="px-4 py-2 rounded-xl bg-[#FAF9F5] border border-[#E5E3DC] text-[#1F1E1D] text-xs font-semibold hover:bg-[#F3F1EC] transition-colors"
                  >
                    Open Solved PDFs (Swadhyay)
                  </button>
                  <button
                    onClick={() => setActiveTab('solver')}
                    className="px-4 py-2 rounded-xl bg-[#FAF9F5] border border-[#E5E3DC] text-[#1F1E1D] text-xs font-semibold hover:bg-[#F3F1EC] transition-colors"
                  >
                    Ask Homework Solver
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3">
                {filteredBooks.map((book) => {
                  const isExpanded = expandedBook === book.filename;
                  const chCount = book.chapter_count || book.chapters?.length || 0;

                  return (
                    <div
                      key={book.filename}
                      className="bg-white rounded-2xl border border-[#E5E3DC] overflow-hidden shadow-2xs transition-all"
                    >
                      <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <button
                          type="button"
                          onClick={() => setExpandedBook(isExpanded ? null : book.filename)}
                          className="flex items-start gap-3 text-left flex-1 min-w-0"
                        >
                          <div className="w-10 h-10 rounded-xl bg-[#FBF0EB] border border-[#C96442]/20 flex items-center justify-center text-[#C96442] flex-shrink-0">
                            <FileText className="w-5 h-5" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-[11px] font-bold text-[#C96442] uppercase tracking-wide">
                                {book.subject}
                              </span>
                              {book.stream && (
                                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#FAF9F5] border border-[#E5E3DC] text-[#6B6862]">
                                  {book.stream}
                                </span>
                              )}
                              <span className="text-[11px] text-[#949088]">
                                • {chCount} chapters
                              </span>
                            </div>
                            <h2 className="text-sm font-bold text-[#1F1E1D] mt-0.5 truncate">
                              {book.book_title}
                            </h2>
                          </div>
                        </button>

                        <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap flex-shrink-0">
                          <button
                            onClick={() => openSolvedSwadhyay(book.subject)}
                            className="px-3 py-1.5 rounded-xl bg-[#FAF9F5] hover:bg-[#F3F1EC] border border-[#E5E3DC] text-xs font-semibold text-[#1F1E1D] flex items-center gap-1.5 transition-colors"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                            <span>Solved Swadhyay</span>
                          </button>

                          <button
                            onClick={() => askTutorAboutBook(book)}
                            className="px-3 py-1.5 rounded-xl bg-[#C96442] hover:bg-[#B25435] text-white text-xs font-semibold flex items-center gap-1.5 transition-colors"
                          >
                            <MessageSquare className="w-3.5 h-3.5" />
                            <span>Ask AI Tutor</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setExpandedBook(isExpanded ? null : book.filename)}
                            className="p-1.5 rounded-lg text-[#6B6862] hover:bg-[#F3F1EC] transition-colors"
                            aria-label="Toggle chapters"
                          >
                            <ChevronRight
                              className={`w-4 h-4 transition-transform ${isExpanded ? 'rotate-90 text-[#C96442]' : ''}`}
                            />
                          </button>
                        </div>
                      </div>

                      {isExpanded && book.chapters && book.chapters.length > 0 && (
                        <div className="border-t border-[#E5E3DC] bg-[#FAF9F5]/70 px-4 py-3 grid grid-cols-1 md:grid-cols-2 gap-2">
                          {book.chapters.map((ch) => (
                            <div
                              key={`${book.filename}-${ch.no}`}
                              className="flex items-center justify-between gap-2 bg-white border border-[#E5E3DC] rounded-xl px-3 py-2"
                            >
                              <div className="min-w-0">
                                <p className="text-xs font-semibold text-[#1F1E1D] truncate">
                                  Ch {ch.no}: {ch.title}
                                </p>
                                {ch.concepts && (
                                  <p className="text-[11px] text-[#6B6862] truncate mt-0.5">
                                    {ch.concepts}
                                  </p>
                                )}
                              </div>
                              <button
                                onClick={() => askTutorAboutBook(book, ch.no, ch.title)}
                                className="px-2.5 py-1 rounded-lg bg-[#FBF0EB] hover:bg-[#C96442] text-[#C96442] hover:text-white text-[11px] font-semibold whitespace-nowrap transition-colors flex-shrink-0"
                              >
                                Teach Chapter
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : (
        <ExerciseZone
          grade={grade}
          initialSubject={exerciseSubject}
          studentName={studentName}
          controlledTab={activeTab === 'swadhyay' ? 'textbook' : 'solver'}
          onTabChange={(tab) => setActiveTab(tab === 'textbook' ? 'swadhyay' : 'solver')}
          embedded={true}
          onNavigateToChat={onNavigateToChat}
          onSaveToNotebook={onSaveToNotebook}
          onOpenGradeModal={onOpenGradeModal}
        />
      )}
    </div>
  );
};
