'use client';

import { SupportShell } from '@/components/support/SupportShell';
import { useApp } from '@/lib/store/AppContext';
import { Headphones, Send } from 'lucide-react';
import React, { useState } from 'react';

export default function SupportLiveChatPage() {
  const { supportLiveChat, sendSupportLiveChat } = useApp();
  const [text, setText] = useState('');

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    sendSupportLiveChat(text.trim());
    setText('');
  };

  return (
    <SupportShell title="Live Chat" showBack backHref="/support/dashboard">
      <div className="rounded-3xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] overflow-hidden flex flex-col min-h-[68vh] shadow-xs">
        <div className="px-4 py-3.5 border-b border-[#E2E8F0] dark:border-[#1E3A5F] flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-[#15803D] text-white flex items-center justify-center shrink-0">
            <Headphones className="w-5 h-5" />
          </div>
          <div>
            <p className="text-sm font-extrabold text-[#102F60] dark:text-white">Tim Dukungan</p>
            <p className="text-[11px] font-semibold text-[#15803D] dark:text-emerald-400">
              Online • Respon ± 2 menit
            </p>
          </div>
        </div>

        <div className="flex-1 p-4 space-y-3 overflow-y-auto bg-[#F5F7FA] dark:bg-[#0A1628]">
          {supportLiveChat.map((m) => (
            <div
              key={m.id}
              className={`flex ${m.senderRole === 'USER' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[82%] rounded-2xl px-4 py-3 text-xs space-y-1 shadow-xs ${
                  m.senderRole === 'USER'
                    ? 'bg-[#DCFCE7] text-[#14532D] dark:bg-[#15803D] dark:text-white'
                    : 'bg-white dark:bg-[#142646] text-[#172033] dark:text-slate-100 border border-[#E2E8F0] dark:border-[#1E3A5F]'
                }`}
              >
                <p className="leading-relaxed">{m.message}</p>
                <p className="text-[10px] opacity-70 text-right tabular-nums">{m.timestamp}</p>
              </div>
            </div>
          ))}
        </div>

        <form
          onSubmit={handleSend}
          className="p-3 border-t border-[#E2E8F0] dark:border-[#1E3A5F] bg-white dark:bg-[#142646] flex items-center gap-2"
        >
          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Tulis pesan..."
            className="flex-1 min-h-[44px] px-4 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-xs"
          />
          <button
            type="submit"
            aria-label="Kirim pesan chat"
            className="min-w-[44px] min-h-[44px] rounded-xl bg-[#15803D] hover:bg-[#166534] text-white flex items-center justify-center shrink-0"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </SupportShell>
  );
}
