import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChevronDown, LogOut, Menu, Search, Settings, X } from 'lucide-react';
import Avatar from '../ui/Avatar.jsx';
import ThemeToggle from './ThemeToggle.jsx';
import NotificationBell from './NotificationBell.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useClickOutside } from '../../lib/useClickOutside.js';
import { useMenuKeys } from '../../lib/useMenuKeys.js';
import { cn } from '../../lib/cn.js';

function ProfileMenu() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const menuRef = useRef(null);
  const triggerRef = useRef(null);
  const close = useCallback(() => setOpen(false), []);
  useClickOutside(ref, close, open);
  useMenuKeys(menuRef, open, close, triggerRef);

  const onLogout = () => {
    setOpen(false);
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <div ref={ref} className="relative">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Open profile menu"
        className="flex items-center gap-2 rounded-xl border border-line bg-surface py-1 pl-1 pr-2 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-primary sm:pr-3"
      >
        <Avatar name={user?.name} size="sm" />
        <span className="hidden max-w-[8rem] truncate text-sm font-semibold text-ink sm:block">{user?.name}</span>
        <ChevronDown aria-hidden className={cn('h-4 w-4 text-muted transition-transform duration-200', open && 'rotate-180')} />
      </button>
      {open && (
        <div ref={menuRef} role="menu" aria-label="Account menu" className="absolute right-0 top-12 z-50 w-64 animate-slide-up overflow-hidden rounded-xl border border-line bg-surface shadow-pop">
          <div className="flex items-center gap-3 border-b border-line p-4">
            <Avatar name={user?.name} />
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-ink">{user?.name}</p>
              <p className="truncate text-xs text-muted">{user?.email}</p>
            </div>
          </div>
          <div className="p-1.5">
            <Link
              to="/settings" role="menuitem" onClick={() => setOpen(false)}
              className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-primary/10 hover:text-primary"
            >
              <Settings aria-hidden className="h-4 w-4" /> Settings
            </Link>
            <button
              type="button" role="menuitem" onClick={onLogout}
              className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold text-danger transition-colors hover:bg-danger/10"
            >
              <LogOut aria-hidden className="h-4 w-4" /> Log out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function Topbar({ onMenu, search, setSearch }) {
  const inputRef = useRef(null);

  // "/" focuses search (unless you are already typing somewhere).
  useEffect(() => {
    const onKey = (e) => {
      const tag = e.target.tagName;
      if (e.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(tag) && !e.target.isContentEditable) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-line bg-surface/90 px-4 backdrop-blur-md sm:px-6 lg:px-8">
      <button
        type="button" onClick={onMenu} aria-label="Open menu"
        className="flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-surface text-ink shadow-sm transition-all hover:border-primary hover:text-primary lg:hidden"
      >
        <Menu className="h-5 w-5" />
      </button>

      <div className="relative min-w-0 flex-1 sm:max-w-md">
        <Search aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-muted" />
        <input
          ref={inputRef}
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search tasks…  ( / )"
          aria-label="Search tasks"
          className="h-10 w-full rounded-xl border border-line bg-app pl-10 pr-9 text-sm text-ink placeholder:text-muted/80 transition-all duration-200 hover:border-primary/60 focus:border-primary focus:bg-surface focus:outline-none focus:ring-4 focus:ring-primary/20 [&::-webkit-search-cancel-button]:hidden"
        />
        {search && (
          <button
            type="button" onClick={() => setSearch('')} aria-label="Clear search"
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <div className="ml-auto flex items-center gap-2 sm:gap-3">
        <ThemeToggle />
        <NotificationBell />
        <ProfileMenu />
      </div>
    </header>
  );
}
