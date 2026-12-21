import { useEffect, useRef } from 'react';

/** Close handlers of open full-screen windows, newest last. */
const handlers: Array<() => void> = [];

const OPEN_LAYER = ['dialog', 'alertdialog', 'menu', 'listbox']
  .map((role) => `[role="${role}"][data-state="open"]`)
  .join(', ');

/** Closes the top window for the Android back button. Returns false when nothing is open. */
export function closeTopWindow(): boolean {
  // menus and dialogs from the UI library lie above our windows and close on Escape
  if (document.querySelector(OPEN_LAYER)) {
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    return true;
  }
  const top = handlers[handlers.length - 1];
  if (top) {
    top();
    return true;
  }
  return false;
}

/** While `open` is true, the Android back button calls `close` instead of leaving the page. */
export function useBackClose(open: boolean, close: () => void) {
  const closeRef = useRef(close);
  closeRef.current = close;
  useEffect(() => {
    if (!open) return;
    const handler = () => closeRef.current();
    handlers.push(handler);
    return () => {
      handlers.splice(handlers.indexOf(handler), 1);
    };
  }, [open]);
}
