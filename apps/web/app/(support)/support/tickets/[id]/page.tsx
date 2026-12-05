'use client';

import { SupportShell } from '@/components/support/SupportShell';
import { useApp } from '@/lib/store/AppContext';
import { Send, User } from 'lucide-react';
import { useParams } from 'next/navigation';
import React, { useState } from 'react';

export default function SupportTicketDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { supportTickets, replyPortalSupportTicket } = useApp();
  const ticket = supportTickets.find((t) => t.id === id) || supportTickets[0];
  const [reply, setReply] = useState('');

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reply.trim() || !ticket) return;
    replyPortalSupportTicket(ticket.id, reply.trim());
    setReply('');
  };

  return (
    <SupportShell title="Detail Tiket" showBack backHref="/support/tickets">
      <div className="space-y-4">
        <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-extrabold font-mono text-[#102F60] dark:text-white">
              {ticket.ticketCode}
            </span>
            <span className="px-2.5 py-1 rounded-md bg-amber-50 text-[#B45309] dark:bg-amber-950/60 dark:text-amber-300 text-[11px] font-bold">
              {ticket.status}
            </span>
          </div>
          <div>
            <h2 className="text-base font-extrabold text-[#102F60] dark:text-white">{ticket.title}</h2>
            <p className="text-xs text-[#5B6474] dark:text-slate-300 mt-0.5">{ticket.category}</p>
            <p className="text-[11px] text-[#5B6474] dark:text-slate-400 mt-1">
              Dibuat: {ticket.createdAt}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] text-xs space-y-1">
            <p className="font-bold text-[#102F60] dark:text-white">Deskripsi</p>
            <p className="text-[#5B6474] dark:text-slate-300 leading-relaxed">{ticket.description}</p>
            {ticket.attachmentName && (
              <p className="text-[11px] font-semibold text-[#15803D] pt-1">
                Lampiran: {ticket.attachmentName}
              </p>
            )}
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 space-y-3">
          <h3 className="text-xs font-extrabold text-[#102F60] dark:text-white uppercase tracking-wider">
            Percakapan
          </h3>
          <div className="space-y-3">
            {ticket.messages.length === 0 ? (
              <p className="text-xs text-[#5B6474] dark:text-slate-400">
                Tiket tercatat dalam antrean. Silakan tulis informasi tambahan bila diperlukan.
              </p>
            ) : (
              ticket.messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex items-start gap-2.5 ${
                    m.senderRole === 'USER' ? 'flex-row-reverse text-right' : ''
                  }`}
                >
                  <div className="w-8 h-8 rounded-full bg-[#15803D] text-white flex items-center justify-center shrink-0">
                    <User className="w-4 h-4" />
                  </div>
                  <div
                    className={`rounded-2xl p-3 text-xs max-w-[85%] space-y-1 ${
                      m.senderRole === 'USER'
                        ? 'bg-[#15803D] text-white'
                        : 'bg-[#F5F7FA] dark:bg-[#0F1F3A] text-[#172033] dark:text-slate-200'
                    }`}
                  >
                    <p className="font-bold">{m.sender}</p>
                    <p className="leading-relaxed">{m.message}</p>
                    <p className="text-[10px] opacity-75">{m.timestamp}</p>
                  </div>
                </div>
              ))
            )}
          </div>

          <form onSubmit={handleSend} className="flex items-center gap-2 pt-2 border-t border-[#E2E8F0] dark:border-[#1E3A5F]">
            <input
              type="text"
              value={reply}
              onChange={(e) => setReply(e.target.value)}
              placeholder="Tulis balasan untuk tiket ini..."
              className="flex-1 min-h-[42px] px-3.5 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-xs"
            />
            <button
              type="submit"
              aria-label="Kirim balasan"
              className="min-w-[44px] min-h-[42px] px-4 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white font-bold text-xs inline-flex items-center gap-1.5"
            >
              <Send className="w-4 h-4" />
              Kirim
            </button>
          </form>
        </div>
      </div>
    </SupportShell>
  );
}
