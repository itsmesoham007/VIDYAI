'use client';

import React, { useState } from 'react';
import {
  Mail,
  Lock,
  User,
  Eye,
  EyeOff,
  Loader2,
  AlertCircle,
  Sparkles,
  BookOpen,
  ShieldCheck,
  ArrowRight,
  Code2,
  Heart,
  GraduationCap,
} from 'lucide-react';
import { VidyAILogo } from '@/components/VidyAILogo';
import {
  auth,
  googleProvider,
  isFirebaseConfigured,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  mapFirebaseAuthError,
  buildProfileFromFirebaseUser,
  VidyaUserProfile,
} from '@/lib/firebase';

interface AuthScreenProps {
  onAuthSuccess: (profile: VidyaUserProfile) => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({ onAuthSuccess }) => {
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [fullName, setFullName] = useState<string>('');
  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [loadingMethod, setLoadingMethod] = useState<'google' | 'email' | 'guest' | null>(null);
  const [errorMsg, setErrorMsg] = useState<string>('');

  const handleGoogleSignIn = async () => {
    setErrorMsg('');
    if (!isFirebaseConfigured || !auth || !googleProvider) {
      setErrorMsg(
        'Firebase keys are not configured in .env yet. Click "Continue as Guest" below to test the full VidyAI flow right away!'
      );
      return;
    }

    setLoadingMethod('google');
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const profile = buildProfileFromFirebaseUser(result.user);
      onAuthSuccess(profile);
    } catch (err: any) {
      setErrorMsg(mapFirebaseAuthError(err));
    } finally {
      setLoadingMethod(null);
    }
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const trimmedEmail = email.trim();
    const trimmedName = fullName.trim();

    if (!trimmedEmail) {
      setErrorMsg('Please enter your email address.');
      return;
    }
    if (!password || password.length < 6) {
      setErrorMsg('Password must be at least 6 characters long.');
      return;
    }
    if (authMode === 'signup' && !trimmedName) {
      setErrorMsg('Please enter your full name to create your VidyAI account.');
      return;
    }

    if (!isFirebaseConfigured || !auth) {
      setErrorMsg(
        'Firebase keys are not configured in .env yet. Click "Continue as Guest" below to explore Standards 1–12 immediately!'
      );
      return;
    }

    setLoadingMethod('email');
    try {
      if (authMode === 'signup') {
        const cred = await createUserWithEmailAndPassword(auth, trimmedEmail, password);
        await updateProfile(cred.user, { displayName: trimmedName });
        const profile = buildProfileFromFirebaseUser(cred.user, null, trimmedName);
        onAuthSuccess(profile);
      } else {
        const cred = await signInWithEmailAndPassword(auth, trimmedEmail, password);
        const profile = buildProfileFromFirebaseUser(cred.user);
        onAuthSuccess(profile);
      }
    } catch (err: any) {
      setErrorMsg(mapFirebaseAuthError(err));
    } finally {
      setLoadingMethod(null);
    }
  };

  const handleContinueAsGuest = () => {
    setErrorMsg('');
    setLoadingMethod('guest');
    const guestProfile: VidyaUserProfile = {
      uid: `guest_${Date.now()}`,
      name: fullName.trim() || 'Guest Student',
      email: 'guest@vidyai.local',
      photoURL: '',
      selectedStandard: null,
      isGuest: true,
      provider: 'guest',
    };
    setTimeout(() => {
      setLoadingMethod(null);
      onAuthSuccess(guestProfile);
    }, 250);
  };

  const isBusy = loadingMethod !== null;

  return (
    <div className="h-screen h-[100dvh] w-full flex flex-col bg-[#FAF9F5] text-[#1F1E1D] overflow-y-auto antialiased relative">
      {/* Subtle Ambient Background */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <div className="absolute -top-32 right-0 w-[520px] h-[520px] rounded-full bg-[#C96442]/8 blur-3xl" />
        <div className="absolute -bottom-32 left-0 w-[460px] h-[460px] rounded-full bg-amber-500/8 blur-3xl" />
      </div>

      {/* Top Minimal Header */}
      <header className="relative z-10 w-full px-5 sm:px-8 py-4 flex items-center justify-between border-b border-[#E5E3DC] bg-white/80 backdrop-blur-sm">
        <VidyAILogo size="sm" showText={true} />
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-full bg-[#FBF0EB] text-[#C96442] border border-[#C96442]/20">
            <GraduationCap className="w-3.5 h-3.5" />
            <span>Standards 1 to 12</span>
          </span>
        </div>
      </header>

      {/* Main Centered Auth Card */}
      <main className="relative z-10 flex-1 flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-md bg-white border border-[#E5E3DC] rounded-3xl shadow-xl overflow-hidden animate-fadeIn">
          {/* Card Hero Banner */}
          <div className="bg-[#F3F1EC] px-6 py-6 border-b border-[#E5E3DC] text-center space-y-2">
            <div className="flex justify-center">
              <div className="p-2.5 rounded-2xl bg-white border border-[#E5E3DC] shadow-xs">
                <VidyAILogo size="md" showText={false} />
              </div>
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#1F1E1D]">
              Welcome to VidyAI
            </h1>
            <p className="text-xs sm:text-sm text-[#6B6862] max-w-xs mx-auto leading-relaxed">
              Sign in to save your progress and select your standard
            </p>
          </div>

          <div className="p-6 space-y-5">
            {/* Firebase Config Notice (only shown if keys not set yet) */}
            {!isFirebaseConfigured && (
              <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-[11px] flex items-start gap-2 leading-relaxed">
                <Sparkles className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold">Demo / Guest Mode Ready:</span> Firebase keys are not configured in{' '}
                  <code className="font-mono bg-amber-100 px-1 rounded">.env.local</code> yet. You can test the complete
                  flow immediately using <strong className="underline">Continue as Guest</strong> below!
                </div>
              </div>
            )}

            {/* Friendly Error Banner */}
            {errorMsg && (
              <div
                role="alert"
                className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium flex items-start gap-2.5 animate-fadeIn"
              >
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Option A: Continue with Google */}
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={isBusy}
              className="w-full py-3 px-4 rounded-2xl bg-[#FAF9F5] hover:bg-[#F3F1EC] border border-[#E5E3DC] hover:border-[#C96442]/40 text-[#1F1E1D] font-bold text-sm flex items-center justify-center gap-3 shadow-xs transition-all active:scale-98 disabled:opacity-60"
            >
              {loadingMethod === 'google' ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-[#C96442]" />
                  <span>Connecting to Google...</span>
                </>
              ) : (
                <>
                  {/* Google G Brand SVG */}
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
                    />
                  </svg>
                  <span>Continue with Google</span>
                </>
              )}
            </button>

            {/* Divider */}
            <div className="relative flex items-center py-1">
              <div className="flex-grow border-t border-[#E5E3DC]" />
              <span className="flex-shrink mx-3 text-[11px] font-bold uppercase tracking-wider text-[#949088]">
                Or with Email & Password
              </span>
              <div className="flex-grow border-t border-[#E5E3DC]" />
            </div>

            {/* Option B: Email & Password Tabs (Sign In / Create Account) */}
            <div className="bg-[#F3F1EC] p-1 rounded-2xl border border-[#E5E3DC] grid grid-cols-2 gap-1">
              <button
                type="button"
                onClick={() => {
                  setAuthMode('signin');
                  setErrorMsg('');
                }}
                className={`py-2 rounded-xl text-xs font-bold transition-all ${
                  authMode === 'signin'
                    ? 'bg-white text-[#C96442] shadow-xs'
                    : 'text-[#6B6862] hover:text-[#1F1E1D]'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode('signup');
                  setErrorMsg('');
                }}
                className={`py-2 rounded-xl text-xs font-bold transition-all ${
                  authMode === 'signup'
                    ? 'bg-white text-[#C96442] shadow-xs'
                    : 'text-[#6B6862] hover:text-[#1F1E1D]'
                }`}
              >
                Create Account
              </button>
            </div>

            <form onSubmit={handleEmailAuth} className="space-y-3.5">
              {/* Full Name (only in Create Account mode) */}
              {authMode === 'signup' && (
                <div className="space-y-1.5 animate-fadeIn">
                  <label className="text-[11px] font-bold text-[#6B6862] uppercase tracking-wider flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5 text-[#C96442]" />
                    <span>Full Name</span>
                  </label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Ananya Sharma"
                    disabled={isBusy}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F5] border border-[#E5E3DC] focus:border-[#C96442] focus:bg-white focus:ring-2 focus:ring-[#C96442]/20 text-sm text-[#1F1E1D] placeholder-[#949088] outline-none transition-all"
                  />
                </div>
              )}

              {/* Email Field */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-[#6B6862] uppercase tracking-wider flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-[#C96442]" />
                  <span>Email Address</span>
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="student@school.com"
                  disabled={isBusy}
                  autoComplete="email"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F5] border border-[#E5E3DC] focus:border-[#C96442] focus:bg-white focus:ring-2 focus:ring-[#C96442]/20 text-sm text-[#1F1E1D] placeholder-[#949088] outline-none transition-all"
                />
              </div>

              {/* Password Field */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-[#6B6862] uppercase tracking-wider flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-[#C96442]" />
                  <span>Password</span>
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={authMode === 'signup' ? 'Create a password (min 6 chars)' : 'Enter your password'}
                    disabled={isBusy}
                    autoComplete={authMode === 'signup' ? 'new-password' : 'current-password'}
                    className="w-full px-3.5 py-2.5 pr-10 rounded-xl bg-[#FAF9F5] border border-[#E5E3DC] focus:border-[#C96442] focus:bg-white focus:ring-2 focus:ring-[#C96442]/20 text-sm text-[#1F1E1D] placeholder-[#949088] outline-none transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#949088] hover:text-[#1F1E1D]"
                    title={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={isBusy}
                className="w-full py-3 px-4 rounded-2xl bg-[#C96442] hover:bg-[#B35536] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-md hover:shadow-lg transition-all active:scale-98 disabled:opacity-60"
              >
                {loadingMethod === 'email' ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>{authMode === 'signup' ? 'Creating Account...' : 'Signing In...'}</span>
                  </>
                ) : (
                  <>
                    <span>{authMode === 'signup' ? 'Create Account & Select Standard' : 'Sign In & Continue'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>

            {/* Continue as Guest Fallback */}
            <div className="pt-2 border-t border-[#E5E3DC] space-y-2">
              <button
                type="button"
                onClick={handleContinueAsGuest}
                disabled={isBusy}
                className="w-full py-2.5 px-4 rounded-2xl bg-[#F3F1EC] hover:bg-[#EAE7DF] text-[#1F1E1D] border border-[#E5E3DC] font-semibold text-xs flex items-center justify-center gap-2 transition-all active:scale-98 disabled:opacity-60"
              >
                {loadingMethod === 'guest' ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#C96442]" />
                    <span>Preparing Guest Session...</span>
                  </>
                ) : (
                  <>
                    <BookOpen className="w-3.5 h-3.5 text-[#C96442]" />
                    <span>Continue as Guest (Local Preview)</span>
                  </>
                )}
              </button>

              <p className="text-[11px] text-center text-[#949088] flex items-center justify-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                <span>Your standard, notes & progress stay saved on refresh</span>
              </p>
            </div>
          </div>
        </div>
      </main>

      {/* Footer Attribution */}
      <footer className="relative z-10 w-full bg-[#F3F1EC] border-t border-[#E5E3DC] px-4 py-2.5 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-[#6B6862]">
        <span>Gujarat Secondary & Higher Secondary Education Board (GSEB) • English Medium</span>
        <div className="flex items-center gap-1.5 font-medium text-[#1F1E1D]">
          <Code2 className="w-3.5 h-3.5 text-[#C96442]" />
          <span className="text-[#6B6862]">Coded & crafted with</span>
          <Heart className="w-3 h-3 text-rose-500 fill-rose-500 inline-block" />
          <span>by <strong className="text-[#C96442] font-bold">Soham Rajpurohit</strong></span>
        </div>
      </footer>
    </div>
  );
};
