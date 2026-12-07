'use client';

import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  GraduationCap,
  Check,
  ArrowRight,
  Compass,
  Award,
  Atom,
  BookOpen,
  User,
  Code2,
  Heart,
  ArrowLeft,
} from 'lucide-react';
import { VidyAILogo } from '@/components/VidyAILogo';
import { UserProfileBadge } from '@/components/UserProfileBadge';
import { VidyaUserProfile } from '@/lib/firebase';

interface StandardSelectionScreenProps {
  user: VidyaUserProfile;
  currentGrade?: number;
  onSelectStandard: (grade: number, displayName: string) => void;
  onSignOut: () => void;
  onCancel?: () => void;
}

interface GradeTier {
  id: string;
  name: string;
  badge: string;
  description: string;
  grades: number[];
  subjects: string;
  icon: React.ReactNode;
  accentBg: string;
}

const GRADE_TIERS: GradeTier[] = [
  {
    id: 'primary',
    name: 'Primary School',
    badge: 'Standards 1 to 5',
    description: 'Joyful, foundational learning with warm analogies, vocabulary, numbers & EVS.',
    grades: [1, 2, 3, 4, 5],
    subjects: 'English (First Language), Mathematics, Environmental Studies (Std 3–5)',
    icon: <Sparkles className="w-5 h-5 text-amber-600" />,
    accentBg: 'bg-amber-500/10 border-amber-500/20 text-amber-800',
  },
  {
    id: 'middle',
    name: 'Middle School',
    badge: 'Standards 6 to 8',
    description: 'Clear step-by-step inquiry with GSEB/NCERT definitions in Science & Social Science.',
    grades: [6, 7, 8],
    subjects: 'English, Mathematics, Science, Social Science',
    icon: <Compass className="w-5 h-5 text-emerald-600" />,
    accentBg: 'bg-emerald-500/10 border-emerald-500/20 text-emerald-800',
  },
  {
    id: 'secondary',
    name: 'Secondary (SSC Board)',
    badge: 'Standards 9 & 10',
    description: 'Rigorous GSEB SSC Board preparation, theorems, formulas, and model examination Q&A.',
    grades: [9, 10],
    subjects: 'English, Mathematics, Science, Social Science, Computer Studies',
    icon: <Award className="w-5 h-5 text-[#C96442]" />,
    accentBg: 'bg-[#C96442]/10 border-[#C96442]/20 text-[#C96442]',
  },
  {
    id: 'higher',
    name: 'Higher Secondary (HSC Board)',
    badge: 'Standards 11 & 12',
    description: 'In-depth derivations, numericals, board syllabus & competitive science foundation.',
    grades: [11, 12],
    subjects: 'Physics, Chemistry, Biology, Mathematics, English, Computer Studies',
    icon: <Atom className="w-5 h-5 text-indigo-600" />,
    accentBg: 'bg-indigo-500/10 border-indigo-500/20 text-indigo-800',
  },
];

export const StandardSelectionScreen: React.FC<StandardSelectionScreenProps> = ({
  user,
  currentGrade,
  onSelectStandard,
  onSignOut,
  onCancel,
}) => {
  const [selectedGrade, setSelectedGrade] = useState<number>(
    user.selectedStandard || currentGrade || 10
  );
  const [studentName, setStudentName] = useState<string>(
    user.name && user.name !== 'Guest Student' ? user.name : ''
  );

  useEffect(() => {
    const emailPrefix = user.email ? user.email.split('@')[0] : '';
    if (user.name && user.name !== 'Guest Student' && user.name !== emailPrefix) {
      setStudentName((prev) => (!prev || prev === emailPrefix ? user.name : prev));
    }
  }, [user.name, user.email]);

  const handleConfirm = (gradeToUse: number) => {
    const cleanName = studentName.trim() || user.name || 'Guest Student';
    onSelectStandard(gradeToUse, cleanName);
  };

  return (
    <div className="h-screen h-[100dvh] w-full flex flex-col bg-[#FAF9F5] text-[#1F1E1D] overflow-hidden antialiased">
      {/* Top Header with User Profile Badge & Sign Out */}
      <header className="flex-shrink-0 bg-white border-b border-[#E5E3DC] px-4 sm:px-8 py-2.5 flex items-center justify-between gap-3 z-20 shadow-2xs">
        <div className="flex items-center gap-3">
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="px-2.5 py-1.5 rounded-xl bg-[#FAF9F5] hover:bg-[#F3F1EC] border border-[#E5E3DC] text-xs font-bold text-[#1F1E1D] flex items-center gap-1.5 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-[#C96442]" />
              <span className="hidden sm:inline">Back</span>
            </button>
          )}
          <VidyAILogo size="sm" showText={true} />
          <span className="hidden md:inline-flex text-[10px] bg-[#C96442]/10 text-[#C96442] px-2.5 py-0.5 rounded-full font-bold uppercase tracking-wider border border-[#C96442]/20">
            {onCancel ? 'Switch Standard' : 'Step 2: Select Standard'}
          </span>
        </div>

        <UserProfileBadge user={user} onSignOut={onSignOut} />
      </header>

      {/* Main Scrollable Selection Area */}
      <main className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 sm:py-6">
        <div className="max-w-4xl mx-auto space-y-4">
          {/* Welcome Banner */}
          <div className="bg-[#F3F1EC] rounded-3xl p-5 sm:p-6 border border-[#E5E3DC] flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-xs">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <GraduationCap className="w-5 h-5 text-[#C96442]" />
                <h1 className="text-lg sm:text-xl font-extrabold text-[#1F1E1D] tracking-tight">
                  Welcome, {user.name || 'Scholar'}! Select Your GSEB Standard
                </h1>
              </div>
              <p className="text-xs sm:text-sm text-[#6B6862]">
                Choose your class from Standard 1 to 12. VidyAI will tailor textbooks, quizzes, and explanations to your syllabus.
              </p>
            </div>

            {/* Editable Classroom Name */}
            <div className="w-full md:w-64 space-y-1">
              <label className="text-[10px] font-bold uppercase tracking-wider text-[#6B6862] flex items-center gap-1">
                <User className="w-3 h-3 text-[#C96442]" />
                <span>Classroom Display Name</span>
              </label>
              <input
                type="text"
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
                placeholder="Your display name"
                className="w-full px-3 py-2 rounded-xl bg-white border border-[#E5E3DC] focus:border-[#C96442] text-xs font-medium text-[#1F1E1D] placeholder-[#949088] outline-none shadow-2xs"
              />
            </div>
          </div>

          {/* 4 GSEB Tiers Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {GRADE_TIERS.map((tier) => {
              const hasSelected = tier.grades.includes(selectedGrade);
              return (
                <div
                  key={tier.id}
                  className={`p-5 rounded-3xl border transition-all flex flex-col justify-between space-y-4 ${
                    hasSelected
                      ? 'bg-white border-[#C96442] shadow-md ring-1 ring-[#C96442]/20'
                      : 'bg-white border-[#E5E3DC] hover:border-[#D5D2C9] shadow-xs'
                  }`}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <div className="p-2 rounded-xl bg-[#FAF9F5] border border-[#E5E3DC]">
                          {tier.icon}
                        </div>
                        <div>
                          <h2 className="text-sm font-bold text-[#1F1E1D]">{tier.name}</h2>
                          <span
                            className={`inline-block mt-0.5 text-[10px] font-bold px-2 py-0.5 rounded-full border ${tier.accentBg}`}
                          >
                            {tier.badge}
                          </span>
                        </div>
                      </div>
                    </div>

                    <p className="text-xs text-[#6B6862] leading-relaxed">{tier.description}</p>
                    <p className="text-[11px] text-[#949088]">
                      <strong className="text-[#6B6862]">Subjects:</strong> {tier.subjects}
                    </p>
                  </div>

                  {/* Standard Pills */}
                  <div className="flex flex-wrap gap-2 pt-2 border-t border-[#E5E3DC]/60">
                    {tier.grades.map((g) => {
                      const isSelected = selectedGrade === g;
                      return (
                        <button
                          key={g}
                          type="button"
                          onClick={() => {
                            setSelectedGrade(g);
                            handleConfirm(g);
                          }}
                          className={`flex-1 min-w-[78px] py-2.5 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                            isSelected
                              ? 'bg-[#C96442] text-white shadow-sm'
                              : 'bg-[#F3F1EC] hover:bg-[#EAE7DF] text-[#1F1E1D] border border-transparent hover:border-[#C96442]/30'
                          }`}
                        >
                          <span>Std {g}</span>
                          {isSelected ? (
                            <Check className="w-3.5 h-3.5" />
                          ) : (
                            <ArrowRight className="w-3 h-3 text-[#949088]" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Primary Confirm CTA */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-[#E5E3DC] shadow-xs">
            <div className="flex items-center gap-2 text-xs text-[#6B6862]">
              <BookOpen className="w-4 h-4 text-[#C96442]" />
              <span>
                Selected: <strong className="text-[#1F1E1D]">Standard {selectedGrade}</strong> (GSEB English Medium)
              </span>
            </div>

            <button
              type="button"
              onClick={() => handleConfirm(selectedGrade)}
              className="w-full sm:w-auto px-6 py-3 rounded-xl bg-[#C96442] hover:bg-[#B35536] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-md transition-all active:scale-98"
            >
              <span>Enter Standard {selectedGrade} Classroom</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="flex-shrink-0 bg-[#F3F1EC] border-t border-[#E5E3DC] px-4 sm:px-6 py-2.5 flex items-center justify-between text-[11px] text-[#6B6862]">
        <span>Strictly English Medium • Gujarat State Board of School Textbooks (GSSTB)</span>
        <div className="flex items-center gap-1.5 font-medium text-[#1F1E1D]">
          <Code2 className="w-3.5 h-3.5 text-[#C96442]" />
          <span className="hidden sm:inline text-[#6B6862]">Coded & crafted with</span>
          <Heart className="w-3 h-3 text-rose-500 fill-rose-500 hidden sm:inline-block" />
          <span>by <strong className="text-[#C96442] font-bold">Soham Rajpurohit</strong></span>
        </div>
      </footer>
    </div>
  );
};
