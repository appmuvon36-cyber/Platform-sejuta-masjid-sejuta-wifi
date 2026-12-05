'use client';

import { AuthProvider } from '@/lib/auth/AuthContext';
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
      <AppProvider mapsApiKey={mapsApiKey}>
        <SystemIndicators />
        {children}
      </AppProvider>
    </AuthProvider>
  );
}
