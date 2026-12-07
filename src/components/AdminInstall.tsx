import { createContext, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { withBasePath } from '@/utils';

interface InstallEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const InstallContext = createContext<InstallEvent | null>(null);
export function AdminInstallProvider({ children }: { children: ReactNode }) {
  const [event, setEvent] = useState<InstallEvent | null>(null);
  useEffect(() => {
    const capture = (e: Event) => {
      e.preventDefault();
      setEvent(e as InstallEvent);
    };
    const installed = () => setEvent(null);
    window.addEventListener('beforeinstallprompt', capture);
    window.addEventListener('appinstalled', installed);
    if (window.isSecureContext && 'serviceWorker' in navigator && import.meta.env.PROD) {
      void navigator.serviceWorker.register(withBasePath('/sw.js', import.meta.env.VITE_BASE_PATH)).catch(() => {
        // Installation can still be offered by a compatible browser.
      });
    }
    return () => {
      window.removeEventListener('beforeinstallprompt', capture);
      window.removeEventListener('appinstalled', installed);
    };
  }, []);
  return <InstallContext.Provider value={event}>{children}</InstallContext.Provider>;
}

export function AdminInstallButton() {
  const event = useContext(InstallContext);
  const [usedEvent, setUsedEvent] = useState<InstallEvent | null>(null);
  if (!event || usedEvent === event) return null;
  const install = async () => {
    setUsedEvent(event);
    try {
      await event.prompt();
      await event.userChoice;
    } catch {
      // The native browser prompt is single-use.
    }
  };
  return <button type="button" onClick={install} className="shrink-0 rounded-lg border border-(--cui-color-stroke-default) px-2.5 py-1.5 text-sm font-medium text-(--cui-color-text-default)">Instalar aplicación</button>;
}
