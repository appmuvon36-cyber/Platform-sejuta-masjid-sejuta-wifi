'use client';

import { StepUpProvider } from '@/components/auth/StepUpProvider';
import { AuthProvider } from '@/lib/auth/AuthContext';
import { NotificationsProvider } from '@/lib/notifications/NotificationsContext';
import { AppProvider } from '@/lib/store/AppContext';
import { SystemIndicators } from '@sejuta/ui/SystemIndicators';
import React from 'react';

export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      <NotificationsProvider>
        <AppProvider>
          <StepUpProvider>
            <SystemIndicators />
            {children}
          </StepUpProvider>
        </AppProvider>
      </NotificationsProvider>
    </AuthProvider>
  );
}
