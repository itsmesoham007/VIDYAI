'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, Loader2, AlertCircle } from 'lucide-react';
import { api, SharedChatLink } from '@/lib/api';
import { VidyAILogo } from '@/components/VidyAILogo';
import { MarkdownWithMath } from '@/lib/renderMarkdown';
import { ChatImageGrid } from '@/components/ChatImageGrid';

export default function SharedChatPage() {
  const params = useParams<{ id: string }>();
  const shareId = params?.id || '';
  const [share, setShare] = useState<SharedChatLink | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!shareId) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await api.getSharedLinkById(shareId);
        if (!cancelled) setShare(res.share);
      } catch {
        if (!cancelled) setError('This shared link does not exist or has been revoked by its owner.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [shareId]);

  return (
    <div className="min-h-screen h-full overflow-y-auto bg-[#FAF9F5] text-[#1F1E1D] flex flex-col">
      <header className="sticky top-0 z-20 bg-white border-b border-[#E5E3DC] px-4 sm:px-6 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <VidyAILogo size="sm" showText={true} />
          <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#F3F1EC] text-[#6B6862]">
            Shared Chat (Read-Only)
          </span>
        </div>
        <Link
          href="/"
          className="px-3 py-1.5 rounded-xl bg-[#C96442] text-white text-xs font-bold flex items-center gap-1.5 hover:bg-[#B55535]"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Open VidyAI</span>
        </Link>
      </header>

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 py-8 space-y-5">
        {loading ? (
          <div className="py-20 flex items-center justify-center gap-2 text-sm text-[#6B6862]">
            <Loader2 className="w-5 h-5 animate-spin text-[#C96442]" />
            <span>Loading shared conversation...</span>
          </div>
        ) : error || !share ? (
          <div className="p-6 rounded-2xl bg-white border border-[#E5E3DC] text-center space-y-2">
            <AlertCircle className="w-7 h-7 text-rose-600 mx-auto" />
            <p className="text-sm font-bold text-[#1F1E1D]">Link Unavailable</p>
            <p className="text-xs text-[#6B6862]">{error}</p>
          </div>
        ) : (
          <>
            <div className="p-4 rounded-2xl bg-white border border-[#E5E3DC] shadow-xs">
              <h1 className="text-lg font-bold text-[#1F1E1D]">{share.title}</h1>
              <p className="text-xs text-[#6B6862] mt-0.5">
                {share.standard} • {share.subject}
              </p>
            </div>

            <div className="space-y-4">
              {(share.messages || []).map((msg, idx) => {
                const isUser = msg.role === 'user';
                return (
                  <div key={idx} className={`flex flex-col ${isUser ? 'items-end' : 'items-start'} space-y-1`}>
                    <span className="text-[11px] font-semibold text-[#6B6862] px-1">
                      {isUser ? 'Student' : 'VidyAI Teacher'}
                    </span>
                    <div
                      className={`rounded-2xl px-4 py-3 text-sm max-w-2xl border ${
                        isUser
                          ? 'bg-[#ECE9E2] text-[#1F1E1D] border-[#E5E3DC]'
                          : 'bg-white text-[#1F1E1D] border-[#E5E3DC] shadow-xs'
                      }`}
                    >
                      {!isUser && msg.images && msg.images.length > 0 && (
                        <ChatImageGrid images={msg.images} query={msg.image_search_query} />
                      )}
                      <MarkdownWithMath content={msg.content} latexAllowed={true} />
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </main>
    </div>
  );
}
