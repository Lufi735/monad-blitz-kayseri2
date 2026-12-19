import type { ReactNode } from 'react';
import { GlassCard } from './GlassCard';
import { StatusBadge, type InvoiceStatusInput } from './StatusBadge';
import { cn } from './cn';

export interface AuctionBidItem {
  id: string;
  bidder: string;
  bidderLabel?: string;
  discountBps: number;
  netPayoutUsdc: number;
  finalityMs?: number;
  refundedPreviousBidder?: string;
  refundedAmountUsdc?: number;
  txHash?: string;
}

export interface AuctionBidCardProps {
  invoiceNumber: string;
  tokenId: number;
  faceValueUsdc: number;
  status: InvoiceStatusInput;
  bestDiscountBps?: number;
  bestPayoutUsdc?: number;
  remainingSeconds?: number;
  bids: AuctionBidItem[];
  actions?: ReactNode;
  className?: string;
}

function formatUsdc(value: number): string {
  return new Intl.NumberFormat('tr-TR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

function formatBps(bps: number): string {
  return `%${(bps / 100).toFixed(2)}`;
}

function shortenAddress(addr: string): string {
  if (addr.length <= 12) return addr;
  return `${addr.slice(0, 6)}…${addr.slice(-4)}`;
}

export function AuctionBidCard({
  invoiceNumber,
  tokenId,
  faceValueUsdc,
  status,
  bestDiscountBps,
  bestPayoutUsdc,
  remainingSeconds,
  bids,
  actions,
  className,
}: AuctionBidCardProps) {
  const latestBid = bids[0];
  const activeBps = bestDiscountBps ?? latestBid?.discountBps;
  const activePayout = bestPayoutUsdc ?? latestBid?.netPayoutUsdc;

  return (
    <GlassCard variant="default" className={cn('space-y-5', className)}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-[#3781fc]/45 bg-[#1951fc]/20 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#cbe9fd]">
              NFT #{tokenId}
            </span>
            <StatusBadge status={status} />
            {typeof remainingSeconds === 'number' && (
              <span className="rounded-full border border-white/15 bg-black/40 px-2.5 py-0.5 font-mono text-[11px] font-medium tabular-nums text-slate-200">
                {remainingSeconds > 0 ? `${remainingSeconds} sn kaldı` : 'Süre Doldu'}
              </span>
            )}
          </div>

          <h4 className="heading-display mt-2.5 text-xl font-extrabold text-white sm:text-2xl">
            Fatura #{invoiceNumber}
          </h4>
        </div>

        <div className="text-right">
          <span className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Fatura Nominal Tutarı
          </span>
          <span className="font-mono text-2xl font-bold tabular-nums text-white">
            {formatUsdc(faceValueUsdc)}{' '}
            <span className="text-sm font-semibold text-[#cbe9fd]">USDC</span>
          </span>
        </div>
      </div>

      {/* Best Reverse Auction Quote */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="glass-card-cobalt rounded-xl p-4">
          <span className="block text-[11px] font-semibold uppercase tracking-wider text-[#cbe9fd]">
            En Düşük İskonto (Lider Teklif)
          </span>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-white">
            {typeof activeBps === 'number' ? formatBps(activeBps) : 'Henüz Teklif Yok'}
          </p>
        </div>

        <div className="rounded-xl border border-white/12 bg-black/35 p-4">
          <span className="block text-[11px] font-semibold uppercase tracking-wider text-slate-300">
            Tedarikçiye Anlık Ödeme
          </span>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-emerald-300">
            {typeof activePayout === 'number' ? `${formatUsdc(activePayout)} USDC` : '—'}
          </p>
        </div>
      </div>

      {/* Instant USDC Refund Highlight */}
      {latestBid?.refundedPreviousBidder && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-400/35 bg-emerald-500/12 px-3.5 py-2.5 text-xs text-emerald-100">
          <span>
            <strong className="font-bold text-white">Anlık USDC İadesi:</strong>{' '}
            Önceki teklif sahibine (
            <span className="font-mono">{shortenAddress(latestBid.refundedPreviousBidder)}</span>)
            anında iade edildi.
          </span>
          {typeof latestBid.refundedAmountUsdc === 'number' && (
            <span className="font-mono font-bold tabular-nums text-emerald-200">
              +{formatUsdc(latestBid.refundedAmountUsdc)} USDC
            </span>
          )}
        </div>
      )}

      {/* Bid History */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Ters Açık Artırma Teklif Akışı ({bids.length})
          </span>
          <span className="font-mono text-[11px] text-[#cbe9fd]/80">
            Daha düşük iskonto kazanır
          </span>
        </div>

        {bids.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/15 bg-black/25 px-4 py-4 text-center text-xs text-slate-400">
            İlk finansör teklifi bekleniyor.
          </div>
        ) : (
          <ul className="space-y-2">
            {bids.slice(0, 4).map((bid, idx) => (
              <li
                key={bid.id}
                className={cn(
                  'flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs',
                  idx === 0
                    ? 'border-[#3781fc]/50 bg-[#1951fc]/15 text-white'
                    : 'border-white/10 bg-black/30 text-slate-300',
                )}
              >
                <div className="flex items-center gap-2">
                  <span
                    className={cn(
                      'inline-flex h-5 items-center rounded-full px-2 font-mono text-[10px] font-bold',
                      idx === 0
                        ? 'bg-[#3781fc] text-white'
                        : 'bg-white/10 text-slate-300',
                    )}
                  >
                    {idx === 0 ? 'LİDER' : `#${bids.length - idx}`}
                  </span>
                  <span className="font-semibold text-white">
                    {bid.bidderLabel ?? shortenAddress(bid.bidder)}
                  </span>
                  <span className="font-mono text-[11px] text-slate-400">
                    {shortenAddress(bid.bidder)}
                  </span>
                </div>

                <div className="flex items-center gap-3 font-mono tabular-nums">
                  <span className="font-bold text-[#cbe9fd]">
                    {formatBps(bid.discountBps)}
                  </span>
                  <span className="text-slate-200">
                    {formatUsdc(bid.netPayoutUsdc)} USDC
                  </span>
                  {typeof bid.finalityMs === 'number' && (
                    <span className="rounded-md border border-[#836ef9]/40 bg-[#836ef9]/15 px-1.5 py-0.5 text-[10px] text-[#e4ddff]">
                      {bid.finalityMs}ms
                    </span>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {actions && (
        <div className="flex flex-wrap items-center gap-2.5 border-t border-white/10 pt-4">
          {actions}
        </div>
      )}
    </GlassCard>
  );
}
