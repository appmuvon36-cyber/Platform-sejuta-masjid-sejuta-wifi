'use client';

import { Field, FormError, inputClass, successButton, textareaClass } from '@/components/portal/Controls';
import { SupportShell } from '@/components/support/SupportShell';
import { TICKET_CATEGORIES } from '@/lib/api/supportLabels';
import { useAction } from '@/lib/api/useAction';
import { createTicket, type TicketCreate } from '@sejuta/api-client';
import { useRouter, useSearchParams } from 'next/navigation';
import React, { Suspense, useState } from 'react';

type Category = TicketCreate['category'];

function NewTicketForm() {
  const router = useRouter();
  const params = useSearchParams();
  const action = useAction();
  const requested = params.get('category');
  const initial = TICKET_CATEGORIES.some((c) => c.value === requested) ? (requested as Category) : 'technical';
  const [category, setCategory] = useState<Category>(initial);
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    let createdId = '';
    void action.run(
      async () => {
        const created = await createTicket({ category, subject: subject.trim(), message: message.trim() });
        createdId = created.ticket.id;
      },
      'Tiket bantuan terkirim',
      () => router.push(`/support/tickets/${createdId}`),
    );
  };

  return (
    <form onSubmit={submit} className="rounded-3xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-4 shadow-xs">
      <Field label="Kategori Permintaan *" htmlFor="category">
        <select id="category" value={category} onChange={(e) => setCategory(e.target.value as Category)} className={inputClass}>
          {TICKET_CATEGORIES.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Judul Permintaan *" htmlFor="subject">
        <input id="subject" required minLength={5} maxLength={160} value={subject} onChange={(e) => setSubject(e.target.value)} className={inputClass} />
      </Field>
      <Field label="Deskripsi Kendala *" htmlFor="message" hint="Jangan sertakan kata sandi atau kode verifikasi.">
        <textarea id="message" required rows={5} maxLength={4000} value={message} onChange={(e) => setMessage(e.target.value)} className={textareaClass} />
      </Field>
      <FormError message={action.error} />
      <button type="submit" disabled={action.busy} className={`${successButton} w-full`}>
        Kirim Tiket
      </button>
    </form>
  );
}

export default function SupportNewTicketPage() {
  return (
    <SupportShell title="Buat Tiket Bantuan" showBack backHref="/support/tickets">
      <Suspense fallback={null}>
        <NewTicketForm />
      </Suspense>
    </SupportShell>
  );
}
