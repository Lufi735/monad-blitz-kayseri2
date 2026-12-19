import { cn } from './cn';

export type CanonicalInvoiceStatus =
  | 'pending'
  | 'verified'
  | 'auction'
  | 'financed'
  | 'settled'
  | 'defaulted';

export type InvoiceStatusInput =
  | CanonicalInvoiceStatus
  | 'Pending'
  | 'Verified'
  | 'InAuction'
  | 'Financed'
  | 'Settled'
  | 'Defaulted';

interface StatusMeta {
  label: string;
  pillClass: string;
  dotClass: string;
}

const STATUS_MAP: Record<CanonicalInvoiceStatus, StatusMeta> = {
  pending: {
    label: 'Onay Bekliyor',
    pillClass: 'border-amber-400/40 bg-amber-400/12 text-amber-200',
    dotClass: 'bg-amber-400',
  },
  verified: {
    label: 'Doğrulandı',
    pillClass: 'border-[#3781fc]/55 bg-[#1951fc]/20 text-[#cbe9fd]',
    dotClass: 'bg-[#3781fc]',
  },
  auction: {
    label: 'Açık Artırmada',
    pillClass: 'border-[#836ef9]/55 bg-[#836ef9]/22 text-[#e4ddff]',
    dotClass: 'bg-[#836ef9] pulse-dot',
  },
  financed: {
    label: 'Fonlandı',
    pillClass: 'border-cyan-400/45 bg-cyan-400/15 text-cyan-200',
    dotClass: 'bg-cyan-400',
  },
  settled: {
    label: 'Ödendi',
    pillClass: 'border-emerald-400/45 bg-emerald-400/15 text-emerald-200',
    dotClass: 'bg-emerald-400',
  },
  defaulted: {
    label: 'Temerrüt',
    pillClass: 'border-red-400/55 bg-red-500/20 text-red-200',
    dotClass: 'bg-red-400 pulse-dot',
  },
};

function normalizeStatus(status: InvoiceStatusInput): CanonicalInvoiceStatus {
  switch (status) {
    case 'Pending':
    case 'pending':
      return 'pending';
    case 'Verified':
    case 'verified':
      return 'verified';
    case 'InAuction':
    case 'auction':
      return 'auction';
    case 'Financed':
    case 'financed':
      return 'financed';
    case 'Settled':
    case 'settled':
      return 'settled';
    case 'Defaulted':
    case 'defaulted':
      return 'defaulted';
  }
}

export interface StatusBadgeProps {
  status: InvoiceStatusInput;
  className?: string;
}

export function StatusBadge({ status, className }: StatusBadgeProps) {
  const meta = STATUS_MAP[normalizeStatus(status)];

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold tracking-tight backdrop-blur-sm',
        meta.pillClass,
        className,
      )}
    >
      <span className={cn('h-1.5 w-1.5 rounded-full', meta.dotClass)} aria-hidden="true" />
      <span>{meta.label}</span>
    </span>
  );
}
