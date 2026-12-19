import type { ReactNode } from 'react';
import { cn } from '../ui/cn';
import { FaucetBar, type FaucetBarProps } from './FaucetBar';
import { Navbar, type NavbarProps } from './Navbar';
import { RoleTabs, type RoleTabId } from './RoleTabs';

export interface AppShellProps {
  navbarProps?: NavbarProps;
  faucetBarProps?: FaucetBarProps;
  showFaucetBar?: boolean;
  heroEyebrow?: string;
  heroTitle?: string;
  heroSubtitle?: string;
  heroDescription?: string;
  heroAction?: ReactNode;
  activeRole?: RoleTabId;
  onRoleChange?: (role: RoleTabId) => void;
  roleCounts?: Partial<Record<RoleTabId, number>>;
  footerNote?: ReactNode;
  children: ReactNode;
  className?: string;
}

export function AppShell({
  navbarProps,
  faucetBarProps,
  showFaucetBar = false,
  heroTitle = 'ÇİFT FATURAYI ENGELLE.\nANINDA LİKİDİTE AÇ.',
  heroSubtitle = 'Monad ~600 ms · Zincir Üstü Faktoring',
  heroDescription = 'B2B faturalarını zincir üstünde doğrulayan, çift finansmanı engelleyen ve canlı ters açık artırmayla anında USDC likiditesi sağlayan Monad protokolü.',
  heroAction,
  activeRole,
  onRoleChange,
  roleCounts,
  footerNote,
  children,
  className,
}: AppShellProps) {
  return (
    <div className={cn('relative min-h-screen overflow-x-clip bg-[#04060d] text-white', className)}>
      {/* Vivid, continuously drifting colorful blurred spheres behind glassmorphic cards */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      >
        <div
          className="ambient-orb-1 absolute -left-20 top-8 h-[30rem] w-[30rem] rounded-full blur-[72px]"
          style={{
            background:
              'radial-gradient(circle, rgba(25, 81, 252, 0.85) 0%, rgba(11, 44, 177, 0.35) 55%, transparent 72%)',
          }}
        />
        <div
          className="ambient-orb-2 absolute -right-20 top-24 h-[28rem] w-[28rem] rounded-full blur-[78px]"
          style={{
            background:
              'radial-gradient(circle, rgba(131, 110, 249, 0.82) 0%, rgba(131, 110, 249, 0.28) 55%, transparent 72%)',
          }}
        />
        <div
          className="ambient-orb-3 absolute bottom-[-6rem] left-[22%] h-[28rem] w-[28rem] rounded-full blur-[76px]"
          style={{
            background:
              'radial-gradient(circle, rgba(56, 189, 248, 0.75) 0%, rgba(55, 129, 252, 0.3) 55%, transparent 72%)',
          }}
        />
        <div
          className="ambient-orb-4 absolute bottom-[12%] right-[14%] h-[24rem] w-[24rem] rounded-full blur-[80px]"
          style={{
            background:
              'radial-gradient(circle, rgba(217, 70, 239, 0.68) 0%, rgba(192, 38, 211, 0.22) 55%, transparent 72%)',
          }}
        />
      </div>

      {/* Subtle 3% film grain overlay to eliminate gradient banding and give frosted glass texture */}
      <svg
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[1] h-full w-full opacity-[0.035] mix-blend-overlay"
      >
        <filter id="trustinvoice-film-grain">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.8"
            numOctaves="3"
            stitchTiles="stitch"
          />
        </filter>
        <rect width="100%" height="100%" filter="url(#trustinvoice-film-grain)" />
      </svg>

      {/* Persistent top darkening vignette above scrolling content, behind Navbar */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 z-20 h-28 bg-gradient-to-b from-[#04060d] via-[#04060d]/85 to-transparent"
      />

      {/* Sticky TrustInvoice Navbar always above the top darkening scrim */}
      <div className="sticky top-3 z-40 mx-auto w-full max-w-[1440px] px-4 pt-3 sm:px-6 lg:px-8">
        <Navbar {...navbarProps} />
      </div>

      <div className="relative z-10 mx-auto w-full max-w-[1440px] space-y-4 px-4 pb-24 pt-2 sm:px-6 lg:px-8">
        {/* Clean, open, airy Hero without boxed clutter */}
        <section className="px-1 py-8 sm:py-12">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-5xl space-y-3">
              <p className="blur-reveal reveal-d1 font-mono text-xs font-semibold uppercase tracking-widest text-[#cbe9fd]">
                {heroSubtitle}
              </p>
              <h1 className="hero-display whitespace-pre-line text-3xl sm:text-5xl lg:text-[3.5rem]">
                {heroTitle}
              </h1>
              {heroDescription && (
                <p className="blur-reveal reveal-d3 max-w-2xl text-sm font-normal leading-relaxed text-slate-300 sm:text-base">
                  {heroDescription}
                </p>
              )}
            </div>

            {heroAction && <div className="blur-reveal reveal-d3 shrink-0">{heroAction}</div>}
          </div>
        </section>

        {showFaucetBar && <FaucetBar {...faucetBarProps} />}

        {activeRole && onRoleChange && (
          <div className="blur-reveal reveal-d3">
            <RoleTabs
              activeRole={activeRole}
              onChange={onRoleChange}
              counts={roleCounts}
            />
          </div>
        )}

        <main className="blur-reveal reveal-d4">{children}</main>

        {/* Subtle borderless Footer */}
        <footer className="border-t border-white/10 pt-4 text-xs text-slate-400">
          {footerNote ?? (
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <strong className="font-semibold text-slate-200">Kapsam (Gate 3):</strong>
              <span>MVP: Snapshot TWAB</span>
              <span>·</span>
              <span className="font-mono text-[#cbe9fd]">gracePeriod: 30s (Mainnet: 7 gün)</span>
              <span>·</span>
              <span>V2: Otomatik Safe/ZK İspatı</span>
            </p>
          )}
        </footer>
      </div>
    </div>
  );
}
