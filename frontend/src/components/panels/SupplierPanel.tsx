'use client';

import type { Hex } from 'viem';
import type { Deployment } from '@/lib/contracts';
import { useFingerprintUsed } from '@/hooks/panels';
import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  FilePlus2,
  Gavel,
  RotateCcw,
  Zap,
} from 'lucide-react';
import {
  Button,
  DuplicateRejectBanner,
  GlassCard,
  StatusBadge,
} from '../ui';
import {
  actorLabel,
  computeCanonicalFingerprint,
  formatDateTime,
  formatUsdc,
  normalizeInvoiceNumber,
  shortHash,
  type MintInvoiceInput,
} from './demoStore';
import type { InvoiceRecord, TrustInvoiceState } from './types';

function toLocalInputValue(unixSec: number): string {
  const date = new Date(unixSec * 1000);
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
}

function ChainFingerprint({ contracts, digest }: { contracts: Deployment; digest: Hex }) {
  const check = useFingerprintUsed(contracts, digest);
  const statusTone = check.isError
    ? 'border-amber-400/40 bg-amber-500/12 text-amber-200'
    : check.data === true
      ? 'border-red-400/45 bg-red-500/15 text-red-200'
      : check.data === false
        ? 'border-emerald-400/40 bg-emerald-500/12 text-emerald-200'
        : 'border-white/15 bg-white/[0.04] text-slate-300';

  return (
    <div
      className={`mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold ${statusTone}`}
      aria-live="polite"
    >
      <span className="font-mono">
        Testnet:{' '}
        {check.isFetching
          ? 'Sorgulanıyor…'
          : check.isError
            ? 'Sorgu başarısız'
            : check.data === true
              ? 'Bu parmak izi zincirde kayıtlı'
              : check.data === false
                ? 'Zincirde kayıtlı değil'
                : 'Bekleniyor'}
      </span>
      <button
        type="button"
        disabled={check.isFetching}
        onClick={() => void check.refetch()}
        className="rounded-md border border-white/15 bg-black/35 px-2 py-0.5 font-mono text-[10px] text-white transition hover:bg-white/15 disabled:opacity-45"
      >
        Yenile
      </button>
    </div>
  );
}

export interface SupplierPanelProps {
  contracts: Deployment;
  state: TrustInvoiceState;
  nowSec: number;
  activeActorAddress: string;
  busy: boolean;
  isLiveMode?: boolean;
  onMint: (input: MintInvoiceInput) => Promise<void>;
  onStartAuction: (invoiceId: string) => Promise<void>;
  onFinalizeAuction: (invoiceId: string) => Promise<void>;
}

const INPUT_CLASS =
  'w-full rounded-xl border border-[#cbe9fd]/15 bg-[#060a18]/85 px-3.5 py-2.5 text-sm text-white outline-none transition focus:border-[#3781fc] focus:ring-2 focus:ring-[#1951fc]/30';

export function SupplierPanel({
  contracts,
  state,
  nowSec,
  activeActorAddress,
  busy,
  isLiveMode = false,
  onMint,
  onStartAuction,
  onFinalizeAuction,
}: SupplierPanelProps) {
  const suppliers = state.actors.filter((a) => a.role === 'supplier');
  const buyers = state.actors.filter((a) => a.role === 'buyer');

  const defaultSupplier =
    suppliers.find((a) => a.address === activeActorAddress) ?? suppliers[0];
  const [supplierAddress, setSupplierAddress] = useState<string>(defaultSupplier?.address ?? '');
  const [buyerAddress, setBuyerAddress] = useState<string>(buyers[0]?.address ?? '');
  const [invoiceNumber, setInvoiceNumber] = useState('INV-2026-1042');
  const [amountInput, setAmountInput] = useState('2400');
  const [dueLocal, setDueLocal] = useState(() => toLocalInputValue(nowSec + 14 * 86400));
  const [copiedHash, setCopiedHash] = useState<string | null>(null);
  const [dismissedDupTxId, setDismissedDupTxId] = useState<string | null>(null);

  useEffect(() => {
    const active = state.actors.find(
      (a) => a.address === activeActorAddress && a.role === 'supplier',
    );
    if (active) setSupplierAddress(active.address);
  }, [activeActorAddress, state.actors]);

  const defaultBuyerAddress = buyers[0]?.address ?? '';
  useEffect(() => {
    if (isLiveMode) {
      setBuyerAddress(defaultBuyerAddress);
    } else if (defaultBuyerAddress) {
      setBuyerAddress(defaultBuyerAddress);
    }
  }, [isLiveMode, defaultBuyerAddress]);

  const amountUsdc = Number(amountInput.replace(',', '.'));
  const dueDateUnix = Math.floor(new Date(dueLocal).getTime() / 1000);
  const normalizedNumber = normalizeInvoiceNumber(invoiceNumber);

  const [checkedHash, setCheckedHash] = useState<Hex>();
  const fingerprint = useMemo(() => {
    if (!supplierAddress || !buyerAddress || !normalizedNumber) return null;
    if (!Number.isFinite(amountUsdc) || amountUsdc <= 0) return null;
    if (!Number.isFinite(dueDateUnix)) return null;
    try {
      return computeCanonicalFingerprint({
        supplier: supplierAddress,
        buyer: buyerAddress,
        invoiceNumber: normalizedNumber,
        amountUsdc,
        dueDateUnix,
      });
    } catch {
      return null;
    }
  }, [supplierAddress, buyerAddress, normalizedNumber, amountUsdc, dueDateUnix]);

  const duplicateInvoice = useMemo(
    () =>
      fingerprint
        ? state.invoices.find((i) => i.canonicalHash.toLowerCase() === fingerprint.toLowerCase())
        : undefined,
    [fingerprint, state.invoices],
  );

  const duplicateTx = useMemo(
    () =>
      state.telemetry.find(
        (t) => t.action === 'mintInvoice' && t.status === 'Reverted' && t.detail?.startsWith('0x'),
      ),
    [state.telemetry],
  );
  const showDuplicateBanner = Boolean(duplicateTx && duplicateTx.id !== dismissedDupTxId);

  const supplierInvoices = state.invoices.filter((i) => i.supplier === supplierAddress);

  async function handleMint() {
    if (!Number.isFinite(amountUsdc) || amountUsdc <= 0 || !normalizedNumber) return;
    await onMint({
      supplier: supplierAddress,
      buyer: buyerAddress,
      invoiceNumber: normalizedNumber,
      amountUsdc,
      dueDateUnix,
    });
  }

  async function copyHash(hash: string) {
    try {
      await navigator.clipboard.writeText(hash);
      setCopiedHash(hash);
      window.setTimeout(() => setCopiedHash((cur) => (cur === hash ? null : cur)), 1500);
    } catch {
      setCopiedHash(null);
    }
  }

  return (
    <section className="space-y-4">
      {showDuplicateBanner && duplicateTx && (
        <DuplicateRejectBanner
          fingerprint={duplicateTx.detail ?? ''}
          invoiceNumber={normalizedNumber}
          message={isLiveMode
            ? 'Bu parmak izi Monad Testnet üzerinde zaten kayıtlı.'
            : 'Simülasyonda bu parmak izi zaten kayıtlı. Zincire işlem gönderilmedi.'}
          onDismiss={() => setDismissedDupTxId(duplicateTx.id)}
        />
      )}

      <div className="grid gap-4 xl:grid-cols-[minmax(360px,430px)_1fr]">
        {/* Mint form */}
        <GlassCard className="h-fit">
          <div className="mb-4 flex items-center gap-2.5">
            <span className="cobalt-pill flex h-9 w-9 items-center justify-center rounded-xl">
              <FilePlus2 className="h-4 w-4 text-white" />
            </span>
            <h2 className="heading-display text-xl font-extrabold text-white">Fatura Bas</h2>
          </div>

          <div className="space-y-3.5">
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-slate-300">Alıcı DAO</span>
                {isLiveMode ? (
                  <input
                    value={buyerAddress}
                    onChange={(e) => setBuyerAddress(e.target.value)}
                    placeholder="0x..."
                    className={`${INPUT_CLASS} font-mono text-xs`}
                  />
                ) : (
                  <select
                    value={buyerAddress}
                    onChange={(e) => setBuyerAddress(e.target.value)}
                    className={INPUT_CLASS}
                  >
                    {buyers.map((b) => (
                      <option key={b.id} value={b.address}>
                        {b.label}
                      </option>
                    ))}
                  </select>
                )}
              </label>

              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-slate-300">Fatura No</span>
                <input
                  value={invoiceNumber}
                  onChange={(e) => setInvoiceNumber(e.target.value)}
                  placeholder="INV-2026-1042"
                  className={`${INPUT_CLASS} font-mono`}
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-slate-300">
                  Tutar (USDC)
                </span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  className={`${INPUT_CLASS} font-mono tabular-nums`}
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-slate-300">Vade</span>
                <input
                  type="datetime-local"
                  value={dueLocal}
                  onChange={(e) => setDueLocal(e.target.value)}
                  className={INPUT_CLASS}
                />
              </label>
            </div>

            <div className="rounded-xl border border-[#3781fc]/30 bg-black/45 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#cbe9fd]">
                  keccak256 Parmak İzi
                </span>
                {duplicateInvoice ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-red-300">
                    <AlertTriangle className="h-3 w-3" /> Kayıtlı (#{duplicateInvoice.tokenId})
                  </span>
                ) : (
                  fingerprint && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-300">
                      <Check className="h-3 w-3" /> {isLiveMode ? 'Önizlemede benzersiz' : 'Simülasyonda benzersiz'}
                    </span>
                  )
                )}
              </div>
              <p className="mt-1 truncate font-mono text-xs text-white">
                {fingerprint ?? 'Geçerli girdi bekleniyor…'}
              </p>
              {fingerprint &&
                (checkedHash === fingerprint ? (
                  <ChainFingerprint contracts={contracts} digest={fingerprint} />
                ) : (
                  <button
                    type="button"
                    onClick={() => setCheckedHash(fingerprint)}
                    className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg border border-[#3781fc]/40 bg-[#1951fc]/15 px-2.5 py-1 text-[11px] font-semibold text-[#cbe9fd] transition hover:border-[#3781fc]/75 hover:bg-[#1951fc]/25 hover:text-white"
                  >
                    Parmak izini Testnet’te kontrol et
                  </button>
                ))}
            </div>

            <div className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-[1fr_auto]">
              <Button
                variant="primary"
                size="lg"
                disabled={busy || !fingerprint}
                onClick={() => void handleMint()}
                leftIcon={<Zap className="h-4 w-4" />}
                className="w-full"
              >
                Faturayı Bas
              </Button>
              <Button
                variant="danger"
                size="lg"
                disabled={busy || !fingerprint}
                onClick={() => void handleMint()}
                title="Aynı faturayı ikinci kez gönderir (Çift Fatura Reddi testi)"
                leftIcon={<RotateCcw className="h-4 w-4" />}
              >
                Çift Fatura Testi
              </Button>
            </div>
          </div>
        </GlassCard>

        {/* Supplier invoices */}
        <GlassCard>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="heading-display text-xl font-extrabold text-white">Faturalarım</h2>
            <span className="rounded-full border border-[#cbe9fd]/25 bg-black/35 px-3 py-1 text-xs font-semibold text-[#cbe9fd]">
              {supplierInvoices.length} kayıt
            </span>
          </div>

          {supplierInvoices.length === 0 ? (
            <p className="rounded-xl border border-dashed border-white/15 bg-black/25 p-6 text-center text-sm text-slate-400">
              Henüz fatura yok.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-white/12 text-[11px] font-bold uppercase tracking-wider text-[#cbe9fd]/80">
                    <th className="pb-2.5 pr-4">Fatura</th>
                    <th className="pb-2.5 pr-4">Tutar</th>
                    <th className="pb-2.5 pr-4">Durum</th>
                    <th className="pb-2.5">Aksiyon</th>
                  </tr>
                </thead>
                <tbody>
                  {supplierInvoices.map((invoice: InvoiceRecord) => {
                    const auction = invoice.auctionId
                      ? state.auctions.find((a) => a.id === invoice.auctionId)
                      : undefined;
                    const bidCount = auction?.bids.length ?? 0;
                    return (
                      <tr key={invoice.id} className="border-b border-white/[0.07] align-middle">
                        <td className="py-3 pr-4">
                          <div className="font-mono text-sm font-bold text-white">
                            #{invoice.tokenId} · {invoice.invoiceNumber}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                            <span>{formatDateTime(invoice.dueDate)}</span>
                            <span>·</span>
                            <button
                              type="button"
                              onClick={() => void copyHash(invoice.canonicalHash)}
                              className="inline-flex items-center gap-1 font-mono text-[#cbe9fd]/90 transition hover:text-white"
                            >
                              {copiedHash === invoice.canonicalHash ? (
                                <Check className="h-3 w-3 text-emerald-300" />
                              ) : (
                                <Copy className="h-3 w-3" />
                              )}
                              {shortHash(invoice.canonicalHash)}
                            </button>
                          </div>
                        </td>
                        <td className="py-3 pr-4 font-mono font-semibold tabular-nums text-[#cbe9fd]">
                          {formatUsdc(invoice.amountUsdc)}
                        </td>
                        <td className="py-3 pr-4">
                          <StatusBadge status={invoice.status} />
                        </td>
                        <td className="py-3">
                          {invoice.status === 'Verified' && (
                            <Button
                              variant="primary"
                              size="sm"
                              disabled={busy}
                              onClick={() => void onStartAuction(invoice.id)}
                              leftIcon={<Gavel className="h-3.5 w-3.5" />}
                            >
                              Açık Artırma Başlat
                            </Button>
                          )}
                          {invoice.status === 'InAuction' && (
                            <Button
                              variant="secondary"
                              size="sm"
                              disabled={busy || bidCount === 0}
                              onClick={() => void onFinalizeAuction(invoice.id)}
                              leftIcon={<Zap className="h-3.5 w-3.5 text-emerald-300" />}
                              className="border-emerald-400/50 bg-emerald-500/20 text-emerald-100 hover:bg-emerald-500/35"
                            >
                              Sonlandır ({bidCount})
                            </Button>
                          )}
                          {invoice.status === 'Pending' && (
                            <span className="text-xs text-amber-200/80">Onay bekliyor</span>
                          )}
                          {invoice.status === 'Financed' && (
                            <span className="text-xs text-cyan-200/90">
                              {actorLabel(state, invoice.nftOwner)}
                            </span>
                          )}
                          {invoice.status === 'Settled' && (
                            <span className="text-xs text-emerald-300">Ödendi</span>
                          )}
                          {invoice.status === 'Defaulted' && (
                            <span className="text-xs font-semibold text-red-300">Temerrüt</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </GlassCard>
      </div>
    </section>
  );
}
