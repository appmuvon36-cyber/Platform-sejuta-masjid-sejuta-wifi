'use client';

import React from 'react';

/** Shared control classes, matching the existing portal styling. */
export const inputClass =
  'w-full min-h-[40px] px-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-xs';
export const textareaClass =
  'w-full p-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] text-xs';
export const cardClass =
  'rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4';
export const primaryButton =
  'min-h-[40px] px-4 rounded-xl bg-[#102F60] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-60';
export const successButton =
  'min-h-[40px] px-4 rounded-xl bg-[#15803D] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-60';
export const dangerButton =
  'min-h-[40px] px-4 rounded-xl bg-red-600 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-60';
export const secondaryButton =
  'min-h-[40px] px-4 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-white dark:bg-[#142646] text-xs font-bold text-[#102F60] dark:text-white inline-flex items-center justify-center gap-1.5 disabled:opacity-60';

export type Tone = 'green' | 'amber' | 'red' | 'blue' | 'slate';

const TONES: Record<Tone, string> = {
  green: 'bg-emerald-50 text-[#15803D] dark:bg-emerald-950/60 dark:text-emerald-300',
  amber: 'bg-amber-50 text-[#B45309] dark:bg-amber-950/60 dark:text-amber-300',
  red: 'bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-300',
  blue: 'bg-[#EBF5FB] text-[#1769C2] dark:bg-[#0F1F3A] dark:text-sky-300',
  slate: 'bg-slate-100 text-[#5B6474] dark:bg-slate-800 dark:text-slate-300',
};

export function Badge({ tone, children }: { tone: Tone; children: React.ReactNode }) {
  return <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold shrink-0 ${TONES[tone]}`}>{children}</span>;
}

export function Field({ label, htmlFor, children, hint }: { label: string; htmlFor: string; children: React.ReactNode; hint?: string }) {
  return (
    <div className="text-xs">
      <label htmlFor={htmlFor} className="block font-bold mb-1">
        {label}
      </label>
      {children}
      {hint && <p className="mt-1 text-[11px] text-[#5B6474] dark:text-slate-400">{hint}</p>}
    </div>
  );
}

export function Tabs<T extends string>({ value, options, onChange }: { value: T; options: { id: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="inline-flex flex-wrap rounded-xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-1 gap-1 w-full sm:w-auto">
      {options.map((t) => (
        <button
          key={t.id}
          type="button"
          onClick={() => onChange(t.id)}
          className={`flex-1 sm:flex-initial px-3.5 py-2 rounded-lg text-xs font-bold ${
            value === t.id ? 'bg-[#15803D] text-white' : 'text-[#5B6474] dark:text-slate-300'
          }`}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

export function Stat({ label, value, tone = 'slate' }: { label: string; value: React.ReactNode; tone?: Tone }) {
  const color = tone === 'green' ? 'text-[#15803D]' : tone === 'amber' ? 'text-[#B45309]' : tone === 'red' ? 'text-red-600' : 'text-[#102F60] dark:text-white';
  return (
    <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 space-y-1">
      <p className="text-xs font-bold text-[#5B6474] dark:text-slate-300">{label}</p>
      <p className={`text-xl font-extrabold tabular-nums ${color}`}>{value}</p>
    </div>
  );
}

/** Inline error text under a form, for a failed submit. */
export function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="p-3 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300">
      {message}
    </p>
  );
}
