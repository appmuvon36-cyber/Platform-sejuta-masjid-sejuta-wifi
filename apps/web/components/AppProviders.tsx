'use client';

import { StepUpProvider } from '@/components/auth/StepUpProvider';
import { AuthProvider } from '@/lib/auth/AuthContext';
import { NotificationsProvider } from '@/lib/notifications/NotificationsContext';
import { AppProvider } from '@/lib/store/AppContext';
import { SystemIndicators } from '@sejuta/ui/SystemIndicators';
import React from 'react';

export function AppProviders({
  children,
  mapsApiKey,
}: {
  children: React.ReactNode;
  mapsApiKey: string;
}) {
  return (
    <AuthProvider>
      <NotificationsProvider>
        <AppProvider mapsApiKey={mapsApiKey}>
          <SystemIndicators />
          {children}
        </AppProvider>
      </NotificationsProvider>
    </AuthProvider>
  );
}
