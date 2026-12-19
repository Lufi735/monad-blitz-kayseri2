import type { ReactNode } from 'react';
import { Button } from '../ui/Button';
import { cn } from '../ui/cn';

export interface FaucetBarProps {
  activeWalletLabel?: string;
  activeWalletAddress?: string;
  usdcBalanceLabel?: string;
  monFaucetUrl?: string;
  contractAddress?: string | null;
  explorerBaseUrl?: string;
  onMintMockUsdc?: () => void;
  mintingUsdc?: boolean;
  extraSlot?: ReactNode;
  className?: string;
}

function shorten(value: string): string {
  if (value.length <= 14) return value;
  return `${value.slice(0, 6)}…${value.slice(-4)}`;
}

export function FaucetBar({
  activeWalletLabel,
  activeWalletAddress,
  usdcBalanceLabel,
  monFaucetUrl = 'https://blitz.devnads.com',
  contractAddress,
  explorerBaseUrl = 'https://testnet.monadvision.com',
  onMintMockUsdc,
  mintingUsdc = false,
  extraSlot,
  className,
}: FaucetBarProps) {
  return (
    <div
      className={cn(
        'glass-card flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3 text-xs',
        className,
      )}
    >
      <div className="flex flex-wrap items-center gap-3">
        <span className="rounded-full border border-[#3781fc]/45 bg-[#1951fc]/20 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-[#cbe9fd]">
          Testnet Yardımcı Çubuğu
        </span>

        {activeWalletLabel && (
          <div className="flex items-center gap-2 text-slate-200">
            <span className="font-semibold text-white">{activeWalletLabel}</span>
            {activeWalletAddress && (
              <span className="font-mono text-[11px] text-[#cbe9fd]/80">
                {shorten(activeWalletAddress)}
              </span>
            )}
            {usdcBalanceLabel && (
              <span className="rounded-md border border-white/15 bg-black/40 px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-emerald-300">
                {usdcBalanceLabel}
              </span>
            )}
          </div>
        )}

        {contractAddress && (
          <a
            href={`${explorerBaseUrl}/address/${contractAddress}`}
            target="_blank"
            rel="noreferrer"
            className="rounded-md border border-white/12 bg-black/35 px-2.5 py-1 font-mono text-[11px] text-slate-200 transition hover:border-[#3781fc]/60 hover:text-white"
          >
            Market: {shorten(contractAddress)} ↗
          </a>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {extraSlot}

        <a
          href={monFaucetUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#cbe9fd]/25 bg-white/[0.06] px-3.5 text-xs font-semibold text-[#cbe9fd] transition hover:border-[#3781fc]/60 hover:bg-[#1951fc]/20 hover:text-white"
        >
          <span>Test MON Faucet</span>
          <span aria-hidden="true">↗</span>
        </a>

        {onMintMockUsdc && (
          <Button
            variant="primary"
            size="sm"
            loading={mintingUsdc}
            onClick={onMintMockUsdc}
          >
            Test USDC Al
          </Button>
        )}
      </div>
    </div>
  );
}
