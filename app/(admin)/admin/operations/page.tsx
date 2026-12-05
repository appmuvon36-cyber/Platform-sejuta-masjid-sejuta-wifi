'use client';

import { AdminShell } from '@/components/admin/AdminShell';
import { ModalCard } from '@/packages/ui/ModalCard';
import { AreaTrendChart } from '@/packages/ui/PortalCharts';
import { Activity, Cloud, CreditCard, Database, Network, Server } from 'lucide-react';
import React, { useState } from 'react';

const OPS_NODES = [
  { id: 'op-1', name: 'Layanan Platform', status: 'Normal', latency: '42 ms', uptime: '99,98%', icon: Activity },
  { id: 'op-2', name: 'API Gateway', status: 'Normal', latency: '28 ms', uptime: '99,99%', icon: Server },
  { id: 'op-3', name: 'Integrasi ISP', status: 'Normal', latency: '64 ms', uptime: '99,92%', icon: Network },
  { id: 'op-4', name: 'Payment', status: 'Normal', latency: '75 ms', uptime: '99,95%', icon: CreditCard },
  { id: 'op-5', name: 'Storage', status: 'Normal', latency: '31 ms', uptime: '99,99%', icon: Database },
  { id: 'op-6', name: 'Realtime', status: 'Normal', latency: '19 ms', uptime: '99,96%', icon: Cloud },
];

export default function AdminOperationsPage() {
  const [selected, setSelected] = useState<(typeof OPS_NODES)[number] | null>(null);

  return (
    <AdminShell title="Monitoring Operasional" showBack backHref="/admin/dashboard">
      <div className="space-y-4">
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {OPS_NODES.map((node) => {
            const Icon = node.icon;
            return (
              <button
                key={node.id}
                type="button"
                onClick={() => setSelected(node)}
                className="rounded-2xl bg-[#ECFDF5] dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-900 p-4 flex flex-col items-center text-center gap-2 hover:border-[#15803D]"
              >
                <div className="w-10 h-10 rounded-xl bg-white dark:bg-[#142646] text-[#15803D] flex items-center justify-center shadow-xs">
                  <Icon className="w-5 h-5" />
                </div>
                <p className="text-xs font-extrabold text-[#102F60] dark:text-white">{node.name}</p>
                <span className="text-[11px] font-bold text-[#15803D] dark:text-emerald-300">
                  {node.status}
                </span>
              </button>
            );
          })}
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#142646] border border-[#E2E8F0] dark:border-[#1E3A5F] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold text-[#102F60] dark:text-white">
              Traffic Platform (24 jam)
            </h2>
            <span className="text-[11px] font-bold text-[#15803D]">Stabil</span>
          </div>
          <AreaTrendChart
            points={[32, 45, 38, 62, 58, 74, 82, 79, 91, 88]}
            labels={['00:00', '06:00', '12:00', '18:00', '24:00']}
          />
        </div>
      </div>

      <ModalCard
        open={selected !== null}
        onClose={() => setSelected(null)}
        title={selected?.name || 'Detail Node'}
        subtitle="Telemetri Kesehatan Sistem"
      >
        {selected && (
          <div className="space-y-2 text-xs">
            <div className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] flex justify-between">
              <span>Status</span>
              <strong className="text-[#15803D]">{selected.status}</strong>
            </div>
            <div className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] flex justify-between">
              <span>Latensi Rata-rata</span>
              <strong className="tabular-nums">{selected.latency}</strong>
            </div>
            <div className="p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#0F1F3A] flex justify-between">
              <span>Ketersediaan (30 hari)</span>
              <strong className="tabular-nums">{selected.uptime}</strong>
            </div>
          </div>
        )}
      </ModalCard>
    </AdminShell>
  );
}
