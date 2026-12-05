import { useEffect } from 'react';

// Keyboard behaviour for a dropdown menu (role="menu" with role="menuitem" children):
// focus moves to the first item on open; Arrow Up/Down, Home and End move between items;
// Escape closes and returns focus to the button that opened it; Tab closes.
export function useMenuKeys(menuRef, open, onClose, triggerRef) {
  useEffect(() => {
    if (!open) return undefined;
    const menu = menuRef.current;
    if (!menu) return undefined;
    const items = () => [...menu.querySelectorAll('[role="menuitem"]:not([disabled])')];
    items()[0]?.focus();
    const onKey = (e) => {
      const list = items();
      const i = list.indexOf(document.activeElement);
      if (e.key === 'ArrowDown') { e.preventDefault(); list[(i + 1) % list.length]?.focus(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); list[(i - 1 + list.length) % list.length]?.focus(); }
      else if (e.key === 'Home') { e.preventDefault(); list[0]?.focus(); }
      else if (e.key === 'End') { e.preventDefault(); list[list.length - 1]?.focus(); }
      else if (e.key === 'Escape') { e.preventDefault(); onClose(); triggerRef?.current?.focus(); }
      else if (e.key === 'Tab') onClose();
    };
    menu.addEventListener('keydown', onKey);
    return () => menu.removeEventListener('keydown', onKey);
  }, [open, menuRef, onClose, triggerRef]);
}
