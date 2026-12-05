'use client';

import { GoogleWorkspacePanel } from '@/components/integrations/GoogleWorkspacePanel';
import { MosqueShell } from '@/components/mosque/MosqueShell';
import { useMosqueWorkspace } from '@/components/mosque/MosqueWorkspace';
import { useAuth } from '@/lib/auth/AuthContext';
import { ROLE_LABELS } from '@/lib/auth/portals';
import {
  BarChart3,
  Building2,
  FileText,
  FolderOpen,
  Globe,
  Settings,
  User,
  Users,
  Wifi,
} from 'lucide-react';
import Link from 'next/link';

function WorkspaceBody() {
  const { me } = useAuth();
  const { active, mosque } = useMosqueWorkspace();
  const mosqueName = mosque?.name ?? active?.organization_name ?? 'Masjid';
  const managerName = me?.actor.display_name || me?.actor.email || 'Pengurus';
  const managerRole = active ? (ROLE_LABELS[active.role] ?? active.role) : '';

  const shortcuts = [
    { href: '/mosque/profile', label: 'Profil Masjid', icon: Building2 },
    { href: '/mosque/pengurus', label: 'Pengurus Masjid', icon: Users },
    { href: '/mosque/campaigns', label: 'Kampanye WiFi', icon: Wifi },
    { href: '/mosque/interests', label: 'Data Minat', icon: FileText },
    { href: '/mosque/reports', label: 'Laporan', icon: BarChart3 },
    { href: '/mosque/documents', label: 'Dokumen', icon: FolderOpen },
    { href: '/mosque/settings', label: 'Pengaturan', icon: Settings },
  ];

  return (
    <div className="space-y-5 max-w-3xl">
      {/* Account Header Card matching Screen 16 */}
      <section className="rounded-3xl bg-[#102F60] text-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-md">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-full bg-white/15 flex items-center justify-center shrink-0">
            <User className="w-6 h-6 text-[#56B8E8]" />
          </div>
          <div>
            <h1 className="text-base font-extrabold">{managerName}</h1>
            <p className="text-xs text-slate-200">
              {managerRole} • {mosqueName}
            </p>
          </div>
        </div>

        <Link
          href="/"
          className="min-h-[40px] px-4 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-bold inline-flex items-center justify-center gap-1.5"
        >
          <Globe className="w-4 h-4" />
          Portal Publik
        </Link>
      </section>

      {/* Full Navigation Shortcuts */}
      <section className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        {shortcuts.map((s) => {
          const Icon = s.icon;
          return (
            <Link
              key={s.href}
              href={s.href}
              className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-3.5 flex items-center gap-2.5 hover:border-[#15803D]"
            >
              <Icon className="w-4 h-4 text-[#15803D] shrink-0" />
              <span className="text-xs font-bold text-[#102F60] dark:text-white">{s.label}</span>
            </Link>
          );
        })}
      </section>

      {/* Real Google Workspace Integration for Mosque Managers */}
      <GoogleWorkspacePanel
        contextTitle={`Koordinasi Pengurus ${mosqueName} (Gmail & Google Calendar)`}
        defaultMosqueName={mosqueName}
      />
    </div>
  );
}

export default function MosqueWorkspacePage() {
  return (
    <MosqueShell title="Menu Akun & Workspace" showBack>
      <WorkspaceBody />
    </MosqueShell>
  );
}
