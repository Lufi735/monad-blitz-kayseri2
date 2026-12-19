import { cn } from './cn';

export type TxToastStatus = 'pending' | 'confirmed' | 'error';

export interface TxToastItem {
  id: string;
  status: TxToastStatus;
  title: string;
  message: string;
  latencyMs?: number;
  txHash?: string;
  explorerUrl?: string;
  actionTag?: string;
}

export interface TxToastProps {
  toast: TxToastItem;
  onDismiss?: (id: string) => void;
  className?: string;
}

const STATUS_STYLE: Record<
  TxToastStatus,
  { border: string; badge: string; label: string }
> = {
  pending: {
    border: 'border-[#3781fc]/55',
    badge: 'bg-[#1951fc]/25 text-[#cbe9fd] border-[#3781fc]/50',
    label: 'Onaylanıyor',
  },
  confirmed: {
    border: 'border-emerald-400/45',
    badge: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/45',
    label: 'Kesinleşti',
  },
  error: {
    border: 'border-red-400/55',
    badge: 'bg-red-500/20 text-red-200 border-red-400/50',
    label: 'Reddedildi',
  },
};

export function TxToast({ toast, onDismiss, className }: TxToastProps) {
  const style = STATUS_STYLE[toast.status];

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'glass-card rounded-2xl border p-4 shadow-2xl transition-all',
        style.border,
        className,
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold',
              style.badge,
            )}
          >
            {style.label}
          </span>
          {typeof toast.latencyMs === 'number' && (
            <span className="rounded-full border border-[#836ef9]/45 bg-[#836ef9]/20 px-2.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-white">
              Makbuz · {toast.latencyMs} ms
            </span>
          )}
          {toast.actionTag && (
            <span className="font-mono text-[11px] text-slate-400">
              {toast.actionTag}
            </span>
          )}
        </div>

        {onDismiss && (
          <button
            type="button"
            onClick={() => onDismiss(toast.id)}
            aria-label="Bildirimi kapat"
            className="rounded-md px-1.5 py-0.5 text-xs text-slate-400 transition hover:bg-white/10 hover:text-white"
          >
            ✕
          </button>
        )}
      </div>

      <p className="mt-2 text-sm font-bold text-white">{toast.title}</p>
      <p className="mt-1 text-xs leading-relaxed text-slate-300">{toast.message}</p>

      {(toast.explorerUrl || toast.txHash) && (
        <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-white/10 pt-2">
          <span className="truncate font-mono text-[11px] text-slate-400">
            {toast.txHash ? `${toast.txHash.slice(0, 10)}…${toast.txHash.slice(-6)}` : 'Monad Testnet'}
          </span>
          {toast.explorerUrl && (
            <a
              href={toast.explorerUrl}
              target="_blank"
              rel="noreferrer"
              className="shrink-0 font-mono text-[11px] font-semibold text-[#cbe9fd] transition hover:text-white"
            >
              Explorer&apos;da Gör ↗
            </a>
          )}
        </div>
      )}
    </div>
  );
}

export interface TxToastContainerProps {
  toasts: TxToastItem[];
  onDismiss?: (id: string) => void;
  className?: string;
}

export function TxToastContainer({
  toasts,
  onDismiss,
  className,
}: TxToastContainerProps) {
  if (toasts.length === 0) return null;

  return (
    <aside
      aria-label="Monad işlem bildirimleri"
      className={cn(
        'fixed bottom-4 right-4 z-50 w-[min(400px,calc(100vw-2rem))] space-y-2.5',
        className,
      )}
    >
      {toasts.slice(0, 4).map((toast) => (
        <TxToast key={toast.id} toast={toast} onDismiss={onDismiss} />
      ))}
    </aside>
  );
}
