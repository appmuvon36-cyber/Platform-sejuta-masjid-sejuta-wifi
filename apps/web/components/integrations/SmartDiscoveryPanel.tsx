'use client';

import { Compass, ExternalLink, Loader2, Search, Sparkles } from 'lucide-react';
import { useState } from 'react';
import Markdown from 'react-markdown';

export function SmartDiscoveryPanel({
  initialQuery = '',
  mode = 'search',
}: {
  initialQuery?: string;
  mode?: 'search' | 'maps';
}) {
  const [activeMode, setActiveMode] = useState<'search' | 'maps'>(mode);
  const [query, setQuery] = useState(initialQuery);
  const [loading, setLoading] = useState(false);
  const [answer, setAnswer] = useState<string | null>(null);
  const [sources, setSources] = useState<Array<{ title: string; uri: string }>>([]);
  const [error, setError] = useState<string | null>(null);

  const handleRun = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setLoading(true);
    setError(null);
    setAnswer(null);
    setSources([]);

    try {
      const endpoint = activeMode === 'maps' ? '/api/ai/maps' : '/api/ai/search';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal memuat hasil pencarian.');
      }
      setAnswer(data.text || '');
      setSources(activeMode === 'maps' ? data.places ?? [] : data.sources ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Terjadi kesalahan pencarian.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-5 space-y-4 shadow-xs">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-[#1769C2]" />
          <h3 className="text-sm font-bold text-[#102F60] dark:text-white">
            Pencarian Informasi & Lokasi Terverifikasi
          </h3>
        </div>
        <div className="inline-flex rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] p-1 border border-[#E2E8F0] dark:border-[#1E3A5F]">
          <button
            type="button"
            onClick={() => setActiveMode('search')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 ${
              activeMode === 'search'
                ? 'bg-[#102F60] text-white'
                : 'text-[#5B6474] dark:text-slate-300'
            }`}
          >
            <Search className="w-3.5 h-3.5" />
            Google Search
          </button>
          <button
            type="button"
            onClick={() => setActiveMode('maps')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 ${
              activeMode === 'maps'
                ? 'bg-[#15803D] text-white'
                : 'text-[#5B6474] dark:text-slate-300'
            }`}
          >
            <Compass className="w-3.5 h-3.5" />
            Google Maps
          </button>
        </div>
      </div>

      <form onSubmit={handleRun} className="flex flex-col sm:flex-row gap-2">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={
            activeMode === 'maps'
              ? 'Cari lokasi masjid atau ketik nama kecamatan dan kota'
              : 'Cari berita literasi digital atau program internet komunitas Indonesia'
          }
          className="flex-1 min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] bg-[#F5F7FA] dark:bg-[#0F1F3A] px-3.5 text-sm text-[#172033] dark:text-white"
        />
        <button
          type="submit"
          disabled={loading}
          className="min-h-[44px] px-5 rounded-xl bg-[#102F60] hover:bg-[#133E82] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 shrink-0 disabled:opacity-60"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
          Telusuri
        </button>
      </form>

      {error && (
        <div className="rounded-xl bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 p-3 text-xs text-amber-800 dark:text-amber-200">
          {error}
        </div>
      )}

      {answer && (
        <div className="rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 space-y-3">
          <div className="prose prose-sm dark:prose-invert max-w-none text-xs sm:text-sm leading-relaxed">
            <Markdown>{answer}</Markdown>
          </div>

          {sources.length > 0 && (
            <div className="pt-2 border-t border-[#E2E8F0] dark:border-[#1E3A5F] space-y-1.5">
              <p className="text-[11px] font-bold text-[#5B6474] dark:text-slate-400">
                Sumber & Tautan Terkait:
              </p>
              <div className="flex flex-wrap gap-2">
                {sources.map((src, idx) => (
                  <a
                    key={`${src.uri}-${idx}`}
                    href={src.uri}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#1769C2] dark:text-[#56B8E8] bg-white dark:bg-[#142646] px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] dark:border-[#1E3A5F] hover:underline"
                  >
                    <ExternalLink className="w-3 h-3 shrink-0" />
                    <span className="truncate max-w-[220px]">{src.title}</span>
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
