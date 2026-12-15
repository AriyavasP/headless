'use client';

import { useEffect } from 'react';
import { startShellStateSync } from '@/lib/shellState';

export default function ShellStateSync() {
  useEffect(() => {
    startShellStateSync();
  }, []);

  return null;
}
