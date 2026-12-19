import { cn } from '../ui/cn';

export type RoleTabId = 'supplier' | 'buyer' | 'financier';

export interface RoleTabMeta {
  id: RoleTabId;
  label: string;
  subtitle?: string;
  badgeCount?: number;
}

export interface RoleTabsProps {
  activeRole: RoleTabId;
  onChange: (role: RoleTabId) => void;
  counts?: Partial<Record<RoleTabId, number>>;
  className?: string;
}

const DEFAULT_ROLES: RoleTabMeta[] = [
  { id: 'supplier', label: 'Tedarikçi' },
  { id: 'buyer', label: 'Alıcı DAO' },
  { id: 'financier', label: 'Finansör' },
];

function RoleIcon({ role }: { role: RoleTabId }) {
  if (role === 'supplier') {
    return (
      <svg
        className="h-4 w-4 shrink-0"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        aria-hidden="true"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"
        />
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 18v-6m-3 3h6" />
      </svg>
    );
  }
  if (role === 'buyer') {
    return (
      <svg
        className="h-4 w-4 shrink-0"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        aria-hidden="true"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M3 10l9-6 9 6M4 10h16v9a1 1 0 01-1 1H5a1 1 0 01-1-1v-9z"
        />
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 14v3m3-3v3m3-3v3" />
      </svg>
    );
  }
  return (
    <svg
      className="h-4 w-4 shrink-0"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      aria-hidden="true"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M13 10V3L4 14h7v7l9-11h-7z"
      />
    </svg>
  );
}

export function RoleTabs({
  activeRole,
  onChange,
  counts,
  className,
}: RoleTabsProps) {
  const activeIndex = Math.max(
    0,
    DEFAULT_ROLES.findIndex((r) => r.id === activeRole),
  );

  return (
    <nav
      aria-label="Protokol rol seçimi"
      className={cn(
        'glass-card relative rounded-2xl p-1.5',
        className,
      )}
    >
      <div className="relative grid grid-cols-1 gap-1.5 sm:grid-cols-3 sm:gap-0">
        {/* Sliding glossy cobalt indicator on desktop */}
        <div
          aria-hidden="true"
          className="cobalt-pill pointer-events-none absolute inset-y-0 left-0 hidden w-1/3 rounded-xl sm:block"
          style={{
            transform: `translate3d(${activeIndex * 100}%, 0, 0)`,
            transition: 'transform 360ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        />

        {DEFAULT_ROLES.map((role) => {
          const isActive = activeRole === role.id;
          const count = counts?.[role.id];

          return (
            <button
              key={role.id}
              type="button"
              onClick={() => onChange(role.id)}
              aria-pressed={isActive}
              className={cn(
                'relative z-10 flex items-center justify-between gap-3 rounded-xl px-4 py-2.5 text-left transition-colors duration-200',
                isActive
                  ? 'cobalt-pill text-white sm:border-transparent sm:bg-none sm:shadow-none'
                  : 'border border-transparent text-slate-300 hover:bg-white/[0.05] hover:text-white',
              )}
            >
              <div className="flex items-center gap-2.5">
                <RoleIcon role={role.id} />
                <span className="heading-display text-base font-extrabold text-white">
                  {role.label}
                </span>
              </div>

              {typeof count === 'number' && (
                <span
                  className={cn(
                    'rounded-full px-2.5 py-0.5 font-mono text-xs font-bold tabular-nums transition-colors',
                    isActive
                      ? 'bg-white/20 text-white'
                      : 'border border-white/15 bg-black/35 text-slate-200',
                  )}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
