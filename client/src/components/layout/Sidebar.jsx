import { NavLink } from 'react-router-dom';
import { X } from 'lucide-react';
import Logo from './Logo.jsx';
import { NAV_SECTIONS, SETTINGS_ITEM } from '../../lib/nav.js';
import { cn } from '../../lib/cn.js';

function NavItem({ item }) {
  const Icon = item.icon;
  return (
    <NavLink
      to={item.to}
      className={({ isActive }) => cn(
        'group flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors duration-150',
        isActive
          ? 'bg-primary/10 font-semibold text-primary'
          : 'text-muted hover:bg-surface-2 hover:text-ink',
      )}
    >
      <Icon aria-hidden className="h-[18px] w-[18px] shrink-0" />
      {item.label}
    </NavLink>
  );
}

export default function Sidebar({ open, onClose }) {
  return (
    <>
      {/* mobile overlay */}
      <div
        onClick={onClose}
        aria-hidden
        className={cn(
          'fixed inset-0 z-30 bg-slate-950/60 backdrop-blur-sm transition-opacity duration-300 lg:hidden',
          open ? 'opacity-100' : 'pointer-events-none opacity-0',
        )}
      />
      <aside
        aria-label="Sidebar"
        className={cn(
          'fixed inset-y-0 left-0 z-40 flex w-72 flex-col border-r border-line bg-surface shadow-pop',
          'transition-[transform,visibility] duration-300 ease-out lg:visible lg:w-64 lg:translate-x-0 lg:shadow-none',
          open ? 'visible translate-x-0' : 'invisible -translate-x-full',
        )}
      >
        <div className="flex h-16 items-center justify-between px-5">
          <Logo />
          <button
            type="button" onClick={onClose} aria-label="Close menu"
            className="rounded-lg p-2 text-muted transition-colors hover:bg-primary/10 hover:text-primary lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav aria-label="Main" className="flex-1 space-y-6 overflow-y-auto px-3 py-4">
          {NAV_SECTIONS.map((section) => (
            <div key={section.label}>
              <p className="mb-1.5 px-3 text-xs font-semibold uppercase tracking-wider text-muted">{section.label}</p>
              <div className="space-y-1">
                {section.items.map((item) => <NavItem key={item.to} item={item} />)}
              </div>
            </div>
          ))}
        </nav>

        <div className="border-t border-line p-3">
          <NavItem item={SETTINGS_ITEM} />
        </div>
      </aside>
    </>
  );
}
