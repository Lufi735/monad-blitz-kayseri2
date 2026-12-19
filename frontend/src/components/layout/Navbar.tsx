import type { ReactNode } from 'react';
import { cn } from '../ui/cn';

export interface NavbarProps {
  networkName?: string;
  chainId?: number;
  isConnectedToMonad?: boolean;
  simulationMode?: boolean;
  explorerContractUrl?: string;
  monFaucetUrl?: string;
  walletSlot?: ReactNode;
  actionsSlot?: ReactNode;
  className?: string;
}

function MonadLogoMark() {
  return (
    <svg
      className="h-5 w-5 shrink-0"
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
    >
      <rect width="32" height="32" rx="8" fill="#836EF9" />
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M16 5.5C14.1 5.5 5.5 14.1 5.5 16C5.5 17.9 14.1 26.5 16 26.5C17.9 26.5 26.5 17.9 26.5 16C26.5 14.1 17.9 5.5 16 5.5ZM16 10.9C17.2 10.9 21.1 14.8 21.1 16C21.1 17.2 17.2 21.1 16 21.1C14.8 21.1 10.9 17.2 10.9 16C10.9 14.8 14.8 10.9 16 10.9Z"
        fill="#FFFFFF"
      />
    </svg>
  );
}

export function Navbar({
  chainId = 10143,
  isConnectedToMonad = true,
  simulationMode = false,
  walletSlot,
  actionsSlot,
  className,
}: NavbarProps) {
  return (
    <header
      className={cn(
        'glass-card relative rounded-2xl px-4 py-2.5 sm:px-5',
        className,
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="cobalt-pill flex h-8 w-8 shrink-0 items-center justify-center rounded-xl">
            <svg
              className="h-4 w-4 text-white"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"
              />
              <path strokeLinecap="round" strokeLinejoin="round" d="M14 2v6h6" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 14l2 2 4-4" />
            </svg>
          </div>
          <span className="heading-display text-lg font-extrabold tracking-tight text-white">
            TrustInvoice
          </span>

          <span
            className={cn(
              'hidden items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-semibold sm:inline-flex',
              isConnectedToMonad
                ? 'border-[#3781fc]/45 bg-[#03195b]/60 text-[#cbe9fd]'
                : 'border-amber-400/50 bg-amber-500/15 text-amber-200',
            )}
          >
            <span
              className={cn(
                'h-1.5 w-1.5 rounded-full',
                isConnectedToMonad ? 'bg-emerald-400 pulse-dot' : 'bg-amber-400',
              )}
              aria-hidden="true"
            />
            <span>Monad #{chainId} · ~600ms</span>
          </span>

          {simulationMode && (
            <span className="rounded-full border border-amber-400/40 bg-amber-400/10 px-2.5 py-0.5 text-[11px] font-semibold text-amber-200">
              Simülasyon
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {actionsSlot}
          {walletSlot}
          <a
            href="https://testnet.monadvision.com"
            target="_blank"
            rel="noreferrer"
            title="Monad Testnet Explorer"
            className="inline-flex items-center gap-2 rounded-lg border border-[#836EF9]/45 bg-[#836EF9]/15 px-2.5 py-1.5 text-xs font-bold tracking-wide text-white shadow-[0_0_16px_rgba(131,110,249,0.28)] transition hover:border-[#836EF9]/80 hover:bg-[#836EF9]/25"
          >
            <MonadLogoMark />
            <span className="hidden sm:inline">MONAD</span>
          </a>
        </div>
      </div>
    </header>
  );
}
