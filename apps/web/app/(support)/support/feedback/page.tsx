'use client';

import { Field, FormError, inputClass, successButton, textareaClass } from '@/components/portal/Controls';
import { MyTicketList } from '@/components/support/MyTicketList';
import { SupportShell } from '@/components/support/SupportShell';
import { useAction } from '@/lib/api/useAction';
import { useResource } from '@/lib/api/useResource';
import { createTicket, listMyTickets } from '@sejuta/api-client';
import React, { useState } from 'react';

export default function SupportFeedbackPage() {
  const tickets = useResource((signal) => listMyTickets(signal), []);
  const action = useAction();
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const feedback = (tickets.data ?? []).filter((t) => t.category === 'feedback');

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    void action.run(
      () => createTicket({ category: 'feedback', subject: subject.trim(), message: message.trim() }),
      'Masukan Anda terkirim ke tim platform',
      () => {
        setSubject('');
        setMessage('');
        tickets.reload();
      },
    );
  };

  return (
    <SupportShell title="Kirim Masukan" showBack backHref="/support/dashboard">
      <div className="space-y-4">
        <form onSubmit={submit} className="rounded-3xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-4 shadow-xs">
          <Field label="Topik Masukan *" htmlFor="fb-subject">
            <input id="fb-subject" required minLength={5} maxLength={160} value={subject} onChange={(e) => setSubject(e.target.value)} className={inputClass} />
          </Field>
          <Field label="Saran atau Evaluasi *" htmlFor="fb-message">
            <textarea id="fb-message" required rows={4} maxLength={4000} value={message} onChange={(e) => setMessage(e.target.value)} className={textareaClass} />
          </Field>
          <FormError message={action.error} />
          <button type="submit" disabled={action.busy} className={`${successButton} w-full`}>
            Kirim Masukan
          </button>
        </form>

        <h2 className="text-sm font-extrabold text-[#102F60] dark:text-white">Masukan Saya</h2>
        <MyTicketList tickets={tickets} items={feedback} emptyTitle="Belum ada masukan yang dikirim" />
      </div>
    </SupportShell>
  );
}
