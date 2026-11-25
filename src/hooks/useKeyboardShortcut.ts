import { useEffect } from 'react';

interface ShortcutOptions {
  key: string;
  metaOrCtrl?: boolean;
  enabled?: boolean;
}

export function useKeyboardShortcut(
  { key, metaOrCtrl = false, enabled = true }: ShortcutOptions,
  handler: (event: KeyboardEvent) => void,
): void {
  useEffect(() => {
    if (!enabled) return;

    const onKeyDown = (event: KeyboardEvent) => {
      const keyMatch = event.key.toLowerCase() === key.toLowerCase();
      if (!keyMatch) return;

      if (metaOrCtrl && !(event.metaKey || event.ctrlKey)) {
        return;
      }

      handler(event);
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [key, metaOrCtrl, enabled, handler]);
}
