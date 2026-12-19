import { GlassCard } from './GlassCard';
import { cn } from './cn';

export interface BuyerReputationCardProps {
  name: string;
  address: string;
  snapshotTwabUsdc: number;
  creditLimitUsdc: number;
  creditUsedUsdc: number;
  tier: 0 | 1 | 2 | 3;
  ratePercent: number;
  settledCount: number;
  uniqueSuppliers: number;
  isBlacklisted?: boolean;
  className?: string;
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat('tr-TR', {
    maximumFractionDigits: 2,
  }).format(value);
}

function shortenAddress(addr: string): string {
  if (addr.length <= 12) return addr;
  return `${addr.slice(0, 6)}…${addr.slice(-4)}`;
}

export function BuyerReputationCard({
  name,
  address,
  snapshotTwabUsdc,
  creditLimitUsdc,
  creditUsedUsdc,
  tier,
  ratePercent,
  settledCount,
  uniqueSuppliers,
  isBlacklisted = false,
  className,
}: BuyerReputationCardProps) {
  const safeLimit = Math.max(creditLimitUsdc, 0);
  const availableUsdc = Math.max(safeLimit - creditUsedUsdc, 0);
  const usageRatio =
    safeLimit > 0 ? Math.min(100, Math.round((creditUsedUsdc / safeLimit) * 100)) : 0;

  return (
    <GlassCard
      variant={isBlacklisted ? 'danger' : 'cobalt'}
      className={cn('relative overflow-hidden', className)}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-[#cbe9fd]/35 bg-[#03195b]/70 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#cbe9fd]">
              Snapshot TWAB (MVP)
            </span>
            <span
              className={cn(
                'rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-bold',
                isBlacklisted
                  ? 'border-red-300/50 bg-red-500/25 text-red-100'
                  : 'border-[#836ef9]/55 bg-[#836ef9]/25 text-white',
              )}
            >
              {isBlacklisted ? 'KARA LİSTE · %0' : `Seviye ${tier} · %${ratePercent} Limit`}
            </span>
          </div>

          <h3 className="heading-display mt-2.5 text-2xl font-extrabold text-white">
            {name}
          </h3>
          <p className="mt-0.5 font-mono text-xs text-[#cbe9fd]/80">
            {shortenAddress(address)}
          </p>
        </div>

        <div className="rounded-xl border border-white/15 bg-black/35 px-3.5 py-2.5 text-right">
          <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-300">
            30G Hazine TWAB
          </span>
          <span className="font-mono text-lg font-bold tabular-nums text-white">
            {formatNumber(snapshotTwabUsdc)}{' '}
            <span className="text-xs font-semibold text-[#cbe9fd]">USDC</span>
          </span>
        </div>
      </div>

      {isBlacklisted ? (
        <div className="mt-4 rounded-xl border border-red-300/40 bg-red-950/60 px-4 py-3 text-xs leading-relaxed text-red-100">
          <strong className="font-bold text-white">Temerrüt Kara Listesi Aktif:</strong>{' '}
          Vade + <span className="font-mono">gracePeriod</span> aşımı nedeniyle bu alıcı DAO
          yeni fatura limitine kapatıldı (<span className="font-mono">0 USDC</span>).
        </div>
      ) : (
        <div className="mt-5 space-y-2">
          <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
            <span className="font-medium text-slate-200">
              Kullanılan Kredi Limiti ({usageRatio}%)
            </span>
            <span className="font-mono font-semibold tabular-nums text-white">
              {formatNumber(creditUsedUsdc)} / {formatNumber(safeLimit)} USDC
            </span>
          </div>

          <div className="h-2.5 w-full overflow-hidden rounded-full border border-white/15 bg-black/45">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#1951fc] via-[#3781fc] to-[#cbe9fd] transition-all duration-300"
              style={{ width: `${usageRatio}%` }}
            />
          </div>

          <div className="flex items-center justify-between text-[11px] text-[#cbe9fd]/85">
            <span>Kullanılabilir Kapasite</span>
            <span className="font-mono font-semibold tabular-nums text-white">
              {formatNumber(availableUsdc)} USDC
            </span>
          </div>
        </div>
      )}

      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-white/12 bg-black/30 px-3 py-2.5">
          <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Ödenen Fatura
          </span>
          <span className="mt-0.5 block font-mono text-lg font-bold tabular-nums text-white">
            {settledCount}
          </span>
        </div>

        <div className="rounded-xl border border-white/12 bg-black/30 px-3 py-2.5">
          <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Tekil Tedarikçi
          </span>
          <span className="mt-0.5 block font-mono text-lg font-bold tabular-nums text-white">
            {uniqueSuppliers}
          </span>
        </div>

        <div className="col-span-2 rounded-xl border border-white/12 bg-black/30 px-3 py-2.5 sm:col-span-1">
          <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Kademeli Oran
          </span>
          <span className="mt-0.5 block font-mono text-lg font-bold tabular-nums text-[#cbe9fd]">
            %{isBlacklisted ? 0 : ratePercent}
          </span>
        </div>
      </div>
    </GlassCard>
  );
}
