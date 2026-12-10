'use client';

import { useApp } from '@/lib/store/AppContext';
import {
  getWorkspaceAccessToken,
  isWorkspaceConfigured,
  signInWithWorkspace,
  signOutWorkspace,
  subscribeWorkspaceUser,
} from '@sejuta/auth/workspaceAuth';
import { ConfirmDialog } from '@sejuta/ui/ConfirmDialog';
import type { User } from 'firebase/auth';
import { Calendar, LogOut, Mail, Plus, RefreshCw, Send } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';

interface GmailPreview {
  id: string;
  subject: string;
  from: string;
  date: string;
  snippet: string;
}

interface CalendarPreview {
  id: string;
  summary?: string;
  location?: string;
  start?: { dateTime?: string; date?: string };
}

export function GoogleWorkspacePanel({
  contextTitle,
  defaultMosqueName,
}: {
  contextTitle: string;
  defaultMosqueName: string;
}) {
  const { showToast } = useApp();
  const [user, setUser] = useState<User | null>(null);
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [loadingAuth, setLoadingAuth] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [emails, setEmails] = useState<GmailPreview[]>([]);
  const [events, setEvents] = useState<CalendarPreview[]>([]);
  const [loadingData, setLoadingData] = useState(false);

  // Send email form + mandatory confirmation modal
  const [emailTo, setEmailTo] = useState('');
  const [emailSubject, setEmailSubject] = useState(`Koordinasi Program WiFi — ${defaultMosqueName}`);
  const [emailBody, setEmailBody] = useState(
    `Assalamu'alaikum,\n\nBerikut informasi koordinasi kampanye Sejuta Masjid, Sejuta WiFi untuk ${defaultMosqueName}.\n\nTerima kasih.`
  );
  const [confirmSendEmail, setConfirmSendEmail] = useState(false);

  // Create calendar event form + mandatory confirmation modal
  const [eventTitle, setEventTitle] = useState(`Sosialisasi Sejuta WiFi — ${defaultMosqueName}`);
  const [eventLocation, setEventLocation] = useState(defaultMosqueName);
  const [eventDate, setEventDate] = useState('');
  const [confirmCreateEvent, setConfirmCreateEvent] = useState(false);

  useEffect(() => {
    void isWorkspaceConfigured().then((ok) => setConfigured(ok));
    const unsub = subscribeWorkspaceUser((u) => setUser(u));
    return () => unsub();
  }, []);

  const fetchWorkspaceData = useCallback(async () => {
    const token = getWorkspaceAccessToken();
    if (!token) return;
    setLoadingData(true);
    setErrorMsg(null);
    try {
      const [gmailRes, calRes] = await Promise.all([
        fetch('/api/workspace/gmail', {
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch('/api/workspace/calendar', {
          headers: { Authorization: `Bearer ${token}` },
        }),
      ]);
      if (gmailRes.ok) {
        const gData = (await gmailRes.json()) as { messages?: GmailPreview[] };
        setEmails(gData.messages ?? []);
      }
      if (calRes.ok) {
        const cData = (await calRes.json()) as { events?: CalendarPreview[] };
        setEvents(cData.events ?? []);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat data Google Workspace.');
    } finally {
      setLoadingData(false);
    }
  }, []);

  const handleConnect = async () => {
    setLoadingAuth(true);
    setErrorMsg(null);
    try {
      const res = await signInWithWorkspace();
      setUser(res.user);
      showToast('Berhasil terhubung ke akun Google Workspace Anda.');
      await fetchWorkspaceData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Autentikasi Google Workspace dibatalkan.');
    } finally {
      setLoadingAuth(false);
    }
  };

  const handleDisconnect = async () => {
    await signOutWorkspace();
    setUser(null);
    setEmails([]);
    setEvents([]);
    showToast('Koneksi Google Workspace diputuskan.');
  };

  const executeSendEmail = async () => {
    const token = getWorkspaceAccessToken();
    if (!token) {
      setErrorMsg('Silakan hubungkan ulang akun Google Anda untuk mengirim email.');
      setConfirmSendEmail(false);
      return;
    }
    setLoadingData(true);
    try {
      const res = await fetch('/api/workspace/gmail', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ to: emailTo, subject: emailSubject, body: emailBody }),
      });
      if (!res.ok) {
        const err = (await res.json()) as { error?: string };
        throw new Error(err.error || 'Gagal mengirim email.');
      }
      showToast('Email koordinasi terkirim via Gmail.');
      setEmailTo('');
      setConfirmSendEmail(false);
      await fetchWorkspaceData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengirim email.');
    } finally {
      setLoadingData(false);
    }
  };

  const executeCreateEvent = async () => {
    const token = getWorkspaceAccessToken();
    if (!token) {
      setErrorMsg('Silakan hubungkan ulang akun Google Anda untuk membuat agenda.');
      setConfirmCreateEvent(false);
      return;
    }
    setLoadingData(true);
    try {
      const start = new Date(eventDate);
      const end = new Date(start.getTime() + 60 * 60 * 1000);
      const res = await fetch('/api/workspace/calendar', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          summary: eventTitle,
          location: eventLocation,
          description: 'Agenda resmi koordinasi program Sejuta Masjid, Sejuta WiFi.',
          startIso: start.toISOString(),
          endIso: end.toISOString(),
        }),
      });
      if (!res.ok) {
        const err = (await res.json()) as { error?: string };
        throw new Error(err.error || 'Gagal membuat agenda Calendar.');
      }
      showToast('Jadwal berhasil ditambahkan ke Google Calendar Anda.');
      setConfirmCreateEvent(false);
      await fetchWorkspaceData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membuat agenda Calendar.');
    } finally {
      setLoadingData(false);
    }
  };

  const hasToken = Boolean(getWorkspaceAccessToken());

  return (
    <section className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 sm:p-5 space-y-4 shadow-xs">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-bold text-[#102F60] dark:text-white break-words">{contextTitle}</h2>
          <p className="text-xs text-[#5B6474] dark:text-slate-300 mt-0.5">
            Sinkronkan email koordinasi Gmail dan jadwal sosialisasi/instalasi ke Google Calendar.
          </p>
        </div>

        {configured && !user ? (
          <button
            type="button"
            onClick={handleConnect}
            disabled={loadingAuth}
            className="gsi-material-button w-full sm:w-auto shrink-0"
          >
            <div className="gsi-material-button-state" />
            <div className="gsi-material-button-content-wrapper">
              <div className="gsi-material-button-icon">
                <svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" style={{ display: 'block' }}>
                  <path
                    fill="#EA4335"
                    d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                  />
                  <path
                    fill="#4285F4"
                    d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                  />
                  <path
                    fill="#34A853"
                    d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                  />
                </svg>
              </div>
              <span className="gsi-material-button-contents">
                {loadingAuth ? 'Menghubungkan...' : 'Masuk dengan Google'}
              </span>
            </div>
          </button>
        ) : user ? (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={hasToken ? fetchWorkspaceData : handleConnect}
              className="flex-1 sm:flex-none min-h-[44px] px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] text-xs font-semibold text-[#102F60] dark:text-white inline-flex items-center justify-center gap-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingData ? 'animate-spin' : ''}`} />
              {hasToken ? 'Muat Ulang' : 'Aktifkan Token'}
            </button>
            <button
              type="button"
              onClick={handleDisconnect}
              className="flex-1 sm:flex-none min-h-[44px] px-3 py-2 rounded-xl border border-red-200 text-xs font-semibold text-red-700 dark:text-red-300 inline-flex items-center justify-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" />
              Putuskan
            </button>
          </div>
        ) : null}
      </div>

      {configured === false && (
        <div className="rounded-xl bg-sky-50 dark:bg-sky-950/50 border border-sky-200 dark:border-sky-800 p-3 text-xs text-[#102F60] dark:text-sky-200">
          Integrasi Gmail dan Google Calendar belum diaktifkan untuk platform ini. Setelah Team Official Sejuta Masjid Sejuta Wifi mengaktifkannya, tombol Masuk dengan Google akan muncul di sini. Sementara itu, gunakan menu Pengurus Masjid atau Tiket Bantuan untuk berkoordinasi.
        </div>
      )}

      {errorMsg && (
        <div className="rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 p-3 text-xs text-red-700 dark:text-red-300">
          {errorMsg}
        </div>
      )}

      {user && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2">
          {/* Gmail Card */}
          <div className="min-w-0 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] p-3.5 sm:p-4 space-y-3 bg-[#F5F7FA] dark:bg-[#0F1F3A]">
            <div className="flex items-center justify-between min-w-0">
              <div className="flex items-center gap-2 text-sm font-bold text-[#102F60] dark:text-white min-w-0">
                <Mail className="w-4 h-4 text-[#1769C2] shrink-0" />
                <span className="truncate">Gmail Terbaru ({user.email})</span>
              </div>
            </div>

            {emails.length > 0 ? (
              <div className="space-y-2 max-h-44 overflow-y-auto">
                {emails.map((em) => (
                  <div key={em.id} className="rounded-lg bg-white dark:bg-[#142646] p-2.5 border border-[#E2E8F0] dark:border-[#1E3A5F]">
                    <p className="text-xs font-bold text-[#172033] dark:text-white truncate">{em.subject}</p>
                    <p className="text-[11px] text-[#5B6474] dark:text-slate-400 truncate">{em.from}</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[#5B6474] dark:text-slate-400">
                {hasToken ? 'Belum ada email termuat atau kotak masuk kosong.' : 'Klik "Aktifkan Token" untuk memuat daftar Gmail terbaru.'}
              </p>
            )}

            <div className="space-y-2 pt-2 border-t border-[#E2E8F0] dark:border-[#1E3A5F]">
              <p className="text-xs font-bold text-[#172033] dark:text-white">Kirim Email Koordinasi</p>
              <input
                type="email"
                value={emailTo}
                onChange={(e) => setEmailTo(e.target.value)}
                placeholder="Masukkan alamat email tujuan"
                className="w-full rounded-lg border border-[#E2E8F0] dark:border-[#1E3A5F] bg-white dark:bg-[#142646] px-3 py-2 text-xs"
              />
              <input
                type="text"
                value={emailSubject}
                onChange={(e) => setEmailSubject(e.target.value)}
                placeholder="Subjek email"
                className="w-full rounded-lg border border-[#E2E8F0] dark:border-[#1E3A5F] bg-white dark:bg-[#142646] px-3 py-2 text-xs"
              />
              <textarea
                rows={2}
                value={emailBody}
                onChange={(e) => setEmailBody(e.target.value)}
                className="w-full rounded-lg border border-[#E2E8F0] dark:border-[#1E3A5F] bg-white dark:bg-[#142646] px-3 py-2 text-xs"
              />
              <button
                type="button"
                disabled={!emailTo.trim()}
                onClick={() => setConfirmSendEmail(true)}
                className="min-h-[44px] w-full rounded-xl bg-[#102F60] hover:bg-[#133E82] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                Kirim via Gmail
              </button>
            </div>
          </div>

          {/* Calendar Card */}
          <div className="min-w-0 rounded-xl border border-[#E2E8F0] dark:border-[#1E3A5F] p-3.5 sm:p-4 space-y-3 bg-[#F5F7FA] dark:bg-[#0F1F3A]">
            <div className="flex items-center gap-2 text-sm font-bold text-[#102F60] dark:text-white">
              <Calendar className="w-4 h-4 text-[#15803D] shrink-0" />
              Jadwal Google Calendar
            </div>

            {events.length > 0 ? (
              <div className="space-y-2 max-h-44 overflow-y-auto">
                {events.map((ev) => (
                  <div key={ev.id} className="rounded-lg bg-white dark:bg-[#142646] p-2.5 border border-[#E2E8F0] dark:border-[#1E3A5F]">
                    <p className="text-xs font-bold text-[#172033] dark:text-white truncate">{ev.summary || '(Agenda)'}</p>
                    <p className="text-[11px] text-[#5B6474] dark:text-slate-400 truncate">
                      {ev.start?.dateTime ? new Date(ev.start.dateTime).toLocaleString('id-ID') : ev.start?.date}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[#5B6474] dark:text-slate-400">
                {hasToken ? 'Belum ada agenda mendatang ditemukan.' : 'Klik "Aktifkan Token" untuk sinkronisasi Google Calendar.'}
              </p>
            )}

            <div className="space-y-2 pt-2 border-t border-[#E2E8F0] dark:border-[#1E3A5F]">
              <p className="text-xs font-bold text-[#172033] dark:text-white">Buat Jadwal Sosialisasi / Survey</p>
              <input
                type="text"
                value={eventTitle}
                onChange={(e) => setEventTitle(e.target.value)}
                placeholder="Nama agenda"
                className="w-full rounded-lg border border-[#E2E8F0] dark:border-[#1E3A5F] bg-white dark:bg-[#142646] px-3 py-2 text-xs"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={eventLocation}
                  onChange={(e) => setEventLocation(e.target.value)}
                  placeholder="Lokasi"
                  className="w-full rounded-lg border border-[#E2E8F0] dark:border-[#1E3A5F] bg-white dark:bg-[#142646] px-3 py-2 text-xs"
                />
                <input
                  type="datetime-local"
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                  className="w-full rounded-lg border border-[#E2E8F0] dark:border-[#1E3A5F] bg-white dark:bg-[#142646] px-3 py-2 text-xs"
                />
              </div>
              <button
                type="button"
                disabled={!eventTitle.trim() || !eventDate}
                onClick={() => setConfirmCreateEvent(true)}
                className="min-h-[44px] w-full rounded-xl bg-[#15803D] hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                <Plus className="w-3.5 h-3.5" />
                Simpan ke Google Calendar
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmSendEmail}
        title="Konfirmasi Pengiriman Email"
        description={`Email akan dikirim dari akun Google Anda ke ${emailTo} dengan subjek "${emailSubject}".`}
        confirmLabel="Kirim Email Sekarang"
        loading={loadingData}
        onConfirm={executeSendEmail}
        onCancel={() => setConfirmSendEmail(false)}
      />

      <ConfirmDialog
        open={confirmCreateEvent}
        title="Konfirmasi Penambahan Agenda"
        description={`Agenda "${eventTitle}" di ${eventLocation} akan ditambahkan ke Google Calendar utama Anda.`}
        confirmLabel="Tambah ke Calendar"
        loading={loadingData}
        onConfirm={executeCreateEvent}
        onCancel={() => setConfirmCreateEvent(false)}
      />
    </section>
  );
}
