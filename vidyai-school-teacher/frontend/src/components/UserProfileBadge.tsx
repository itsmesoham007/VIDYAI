'use client';

import React, { useState } from 'react';
import { LogOut, User as UserIcon } from 'lucide-react';
import { VidyaUserProfile } from '@/lib/firebase';

interface UserProfileBadgeProps {
  user: VidyaUserProfile;
  onSignOut: () => void;
  compact?: boolean;
}

export const UserProfileBadge: React.FC<UserProfileBadgeProps> = ({
  user,
  onSignOut,
  compact = false,
}) => {
  const [imgError, setImgError] = useState(false);

  const initials = (user.name || 'G')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');

  return (
    <div className="flex items-center gap-2">
      {/* User Profile Pill */}
      <div
        className="flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-full bg-[#FAF9F5] border border-[#E5E3DC] shadow-2xs"
        title={user.email || (user.isGuest ? 'Guest Session' : user.name)}
      >
        {user.photoURL && !imgError ? (
          <img
            src={user.photoURL}
            alt={user.name}
            onError={() => setImgError(true)}
            className="w-6 h-6 rounded-full object-cover border border-[#E5E3DC]"
            referrerPolicy="no-referrer"
          />
        ) : (
          <div className="w-6 h-6 rounded-full bg-[#C96442] text-white flex items-center justify-center text-[10px] font-bold shrink-0">
            {initials || <UserIcon className="w-3.5 h-3.5" />}
          </div>
        )}

        <div className="flex flex-col leading-tight max-w-[130px] sm:max-w-[170px]">
          <span className="text-xs font-bold text-[#1F1E1D] truncate">
            {user.name || 'Guest Student'}
          </span>
          {!compact && (
            <span className="text-[10px] text-[#6B6862] truncate hidden sm:block">
              {user.isGuest ? 'Guest Mode (Local)' : user.email}
            </span>
          )}
        </div>
      </div>

      {/* Sign Out Button */}
      <button
        type="button"
        onClick={onSignOut}
        className="px-2.5 py-1.5 rounded-xl bg-white hover:bg-rose-50 text-[#6B6862] hover:text-rose-700 border border-[#E5E3DC] hover:border-rose-200 text-xs font-bold flex items-center gap-1.5 transition-all shadow-2xs active:scale-95"
        title="Sign Out"
      >
        <LogOut className="w-3.5 h-3.5" />
        <span className="hidden sm:inline">Sign Out</span>
      </button>
    </div>
  );
};
