'use client';

import { FinanceShell } from '@/components/finance/FinanceShell';
import { TransactionForm } from '@/components/finance/TransactionForm';
import { TransactionList } from '@/components/finance/TransactionList';
import { successButton } from '@/components/portal/Controls';
import { useAuth } from '@/lib/auth/AuthContext';
import { PlusCircle } from 'lucide-react';
import { useRouter } from 'next/navigation';
import React, { useState } from 'react';

export default function FinanceInflowsPage() {
  const { me } = useAuth();
  const router = useRouter();
  const canRecord = (me?.capabilities ?? []).includes('finance.transaction.record');
  const [formOpen, setFormOpen] = useState(false);

  return (
    <FinanceShell title="Penerimaan Dana" showBack backHref="/finance/dashboard">
      <div className="space-y-4">
        {canRecord && (
          <div className="flex justify-end">
            <button type="button" onClick={() => setFormOpen(true)} className={`${successButton} min-h-[44px]`}>
              <PlusCircle className="w-4 h-4" />
              Catat Penerimaan
            </button>
          </div>
        )}
        <TransactionList direction="inflow" />
      </div>
      {formOpen && <TransactionForm direction="inflow" onClose={() => setFormOpen(false)} onSaved={(id) => router.push(`/finance/transactions/${id}`)} />}
    </FinanceShell>
  );
}
