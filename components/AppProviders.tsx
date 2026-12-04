'use client';

import { AppProvider } from '@/lib/store/AppContext';
import { SystemIndicators } from '@/packages/ui/SystemIndicators';
import React from 'react';

export function AppProviders({
  children,
  mapsApiKey,
}: {
  children: React.ReactNode;
  mapsApiKey: string;
}) {
  return (
    <AppProvider mapsApiKey={mapsApiKey}>
      <SystemIndicators />
      {children}
    </AppProvider>
  );
}
