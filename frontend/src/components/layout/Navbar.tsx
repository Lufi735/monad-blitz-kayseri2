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

export function Navbar({
  networkName = 'Monad Testnet',
  chainId = 10143,
  isConnectedToMonad = true,
  simulationMode = false,
  explorerContractUrl,
  monFaucetUrl = 'https://blitz.devnads.com',
  walletSlot,
  actionsSlot,
  className,
}: NavbarProps) {
  return (
    <header
      className={cn(
        'glass-card relative rounded-2xl px-4 py-3 sm:px-5',
        className,
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Brand mark */}
        <div className="flex items-center gap-3">
          <div className="cobalt-pill flex h-9 w-9 shrink-0 items-center justify-center rounded-xl">
            <svg
              className="h-4.5 w-4.5 text-white"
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
          <span className="heading-display text-lg font-extrabold tracking-tight text-white sm:text-xl">
            TrustInvoice
          </span>
        </div>

        {/* Minimal Network & Faucet Pills */}
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={cn(
              'inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold backdrop-blur-sm',
              isConnectedToMonad
                ? 'border-[#3781fc]/50 bg-[#03195b]/70 text-[#cbe9fd]'
                : 'border-amber-400/50 bg-amber-500/15 text-amber-200',
            )}
          >
            <span
              className={cn(
                'h-2 w-2 rounded-full',
                isConnectedToMonad ? 'bg-emerald-400 pulse-dot' : 'bg-amber-400',
              )}
              aria-hidden="true"
            />
            <span>{networkName}</span>
            <span className="font-mono text-[11px] text-white/80">#{chainId} · ~600ms</span>
          </span>

          {simulationMode && (
            <span className="rounded-full border border-amber-400/40 bg-amber-400/10 px-2.5 py-1 text-[11px] font-semibold text-amber-200">
              Simülasyon
            </span>
          )}

          <a
            href={monFaucetUrl}
            target="_blank"
            rel="noreferrer"
            className="hidden rounded-full border border-white/15 bg-white/[0.05] px-3 py-1 font-mono text-[11px] font-semibold text-[#cbe9fd] transition hover:border-[#3781fc]/60 hover:text-white sm:inline-flex"
          >
            Faucet ↗
          </a>

          {explorerContractUrl && (
            <a
              href={explorerContractUrl}
              target="_blank"
              rel="noreferrer"
              className="hidden rounded-full border border-white/15 bg-white/[0.05] px-3 py-1 font-mono text-[11px] font-semibold text-[#cbe9fd] transition hover:border-[#3781fc]/60 hover:text-white md:inline-flex"
            >
              Kontrat ↗
            </a>
          )}
        </div>

        {(walletSlot || actionsSlot) && (
          <div className="flex flex-wrap items-center gap-2">
            {actionsSlot}
            {walletSlot}
          </div>
        )}
      </div>
    </header>
  );
}
