'use client';

import { useState } from 'react';
import { Button } from './Button';
import { cn } from './cn';

export interface DuplicateRejectBannerProps {
  fingerprint: string;
  invoiceNumber?: string;
  latencyMs?: number;
  txHash?: string;
  explorerUrl?: string;
  message?: string;
  onDismiss?: () => void;
  className?: string;
}

export function DuplicateRejectBanner({
  fingerprint,
  invoiceNumber,
  latencyMs,
  txHash,
  explorerUrl,
  message = 'Aynı fatura parmak izi (keccak256) zaten kayıtlı; ikinci kez finansman zincir üstünde engellendi.',
  onDismiss,
  className,
}: DuplicateRejectBannerProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(fingerprint);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable in restricted browser context.
    }
  };

  return (
    <div
      role="alert"
      aria-live="assertive"
      className={cn('reject-glow rounded-2xl p-5', className)}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-red-300/40 bg-red-500/25 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-red-100">
              DuplicateFingerprint
            </span>
            {typeof latencyMs === 'number' && (
              <span className="rounded-full border border-white/20 bg-black/40 px-2.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-white">
                ~{latencyMs} ms
              </span>
            )}
            {invoiceNumber && (
              <span className="font-mono text-xs text-red-100/90">#{invoiceNumber}</span>
            )}
          </div>

          <h4 className="heading-display text-xl font-extrabold text-white sm:text-2xl">
            Çift Fatura Reddedildi
          </h4>
          <p className="text-xs text-red-50/90 sm:text-sm">{message}</p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="rounded-lg border border-white/20 bg-white/10 px-2.5 py-1.5 font-mono text-[11px] font-semibold text-white transition hover:bg-white/20"
          >
            {copied ? 'Kopyalandı ✓' : `${fingerprint.slice(0, 10)}… Kopyala`}
          </button>
          {explorerUrl && (
            <a
              href={explorerUrl}
              target="_blank"
              rel="noreferrer"
              className="rounded-lg border border-[#cbe9fd]/30 bg-[#1951fc]/25 px-2.5 py-1.5 font-mono text-[11px] font-semibold text-[#cbe9fd] transition hover:bg-[#1951fc]/40 hover:text-white"
            >
              {txHash ? 'Explorer ↗' : 'Explorer ↗'}
            </a>
          )}
          {onDismiss && (
            <Button
              variant="ghost"
              size="sm"
              onClick={onDismiss}
              className="border border-white/15 bg-black/25 text-white hover:bg-black/45"
            >
              Kapat
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
