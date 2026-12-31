import { useCallback, useEffect, useState } from 'react';

export type ResolvedScheme = 'light' | 'dark';

const STORAGE_KEY = 'color-scheme';

function getSystemScheme(): ResolvedScheme {
  if (typeof window === 'undefined' || !window.matchMedia) return 'light';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function getStoredOverride(): ResolvedScheme | null {
  try {
    const val = localStorage.getItem(STORAGE_KEY);
    return val === 'light' || val === 'dark' ? val : null;
  } catch {
    return null;
  }
}

function syncMeta(override: ResolvedScheme | null) {
  if (typeof document === 'undefined') return;
  let meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
  if (!meta) {
    meta = document.createElement('meta');
    meta.name = 'color-scheme';
    document.head.appendChild(meta);
  }
  meta.content = override ?? 'light dark';
}

export function useColorScheme() {
  const [override, setOverride] = useState<ResolvedScheme | null>(() => getStoredOverride());
  const [systemScheme, setSystemScheme] = useState<ResolvedScheme>(() => getSystemScheme());

  const resolved: ResolvedScheme = override ?? systemScheme;

  useEffect(() => {
    syncMeta(override);
  }, [override]);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => {
      setSystemScheme(e.matches ? 'dark' : 'light');
    };
    mq.addEventListener('change', onChange);

    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) {
        setOverride(getStoredOverride());
      }
    };
    window.addEventListener('storage', onStorage);

    return () => {
      mq.removeEventListener('change', onChange);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const toggleScheme = useCallback(() => {
    const currentRendered: ResolvedScheme = override ?? getSystemScheme();
    const target: ResolvedScheme = currentRendered === 'dark' ? 'light' : 'dark';
    const currentSystem = getSystemScheme();

    const nextOverride = target === currentSystem ? null : target;
    try {
      if (nextOverride) {
        localStorage.setItem(STORAGE_KEY, nextOverride);
      } else {
        localStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      // Still apply in-memory when storage is blocked
    }
    setOverride(nextOverride);
    syncMeta(nextOverride);
  }, [override]);

  return {
    scheme: resolved,
    isOverride: override !== null,
    toggleScheme,
  };
}
