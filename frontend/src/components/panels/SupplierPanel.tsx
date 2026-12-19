'use client';

import { useEffect, useMemo, useState } from 'react';
import type { Hex } from 'viem';
import type { Deployment } from '@/lib/contracts';
import { useFingerprintUsed } from '@/hooks/panels';
import {
  AlertTriangle,
  Copy,
  Check,
  Gavel,
  FilePlus2,
  RotateCcw,
  Zap,
} from 'lucide-react';
import {
  actorLabel,
  computeCanonicalFingerprint,
  findActor,
  formatDateTime,
  formatUsdc,
  normalizeInvoiceNumber,
  shortHash,
  type MintInvoiceInput,
} from './demoStore';
import type { InvoiceRecord, InvoiceStatus, TrustInvoiceState } from './types';

const STATUS_STYLES: Record<InvoiceStatus, string> = {
  Pending: 'border-amber-400/40 bg-amber-400/10 text-amber-300',
  Verified: 'border-sky-400/40 bg-sky-400/10 text-sky-300',
  InAuction: 'border-violet-400/40 bg-violet-400/10 text-violet-300',
  Financed: 'border-emerald-400/40 bg-emerald-400/10 text-emerald-300',
  Settled: 'border-zinc-500/40 bg-zinc-500/10 text-zinc-300',
  Defaulted: 'border-red-500/50 bg-red-500/10 text-red-300',
};

function StatusBadge({ status }: { status: InvoiceStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${STATUS_STYLES[status]}`}
    >
      {status}
    </span>
  );
}

function toLocalInputValue(unixSec: number): string {
  const date = new Date(unixSec * 1000);
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
}

function ChainFingerprint({ contracts, digest }: { contracts: Deployment; digest: Hex }) {
  const check = useFingerprintUsed(contracts, digest);
  return (
    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs" aria-live="polite">
      <span className={check.data || check.isError ? 'text-amber-300' : 'text-zinc-300'}>
        Monad Testnet · {check.isFetching ? 'Kontrol ediliyor…' :
          check.isError ? 'Sorgu başarısız' :
          check.data === true ? 'Bu parmak izi kayıtlı' :
          check.data === false ? 'Bu parmak izi kayıtlı değil' : 'Veri bekleniyor'}
      </span>
      <button type="button" className="underline" disabled={check.isFetching}
        onClick={() => void check.refetch()}>Yenile</button>
    </div>
  );
}

export interface SupplierPanelProps {
  contracts: Deployment;
  state: TrustInvoiceState;
  nowSec: number;
  activeActorAddress: string;
  busy: boolean;
  onMint: (input: MintInvoiceInput) => Promise<void>;
  onStartAuction: (invoiceId: string) => Promise<void>;
  onFinalizeAuction: (invoiceId: string) => Promise<void>;
}

export function SupplierPanel({
  contracts,
  state,
  nowSec,
  activeActorAddress,
  busy,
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

  // Keep the selected supplier aligned with the global actor bar.
  useEffect(() => {
    const active = state.actors.find(
      (a) => a.address === activeActorAddress && a.role === 'supplier',
    );
    if (active) setSupplierAddress(active.address);
  }, [activeActorAddress, state.actors]);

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

  // Latest duplicate-mint telemetry drives the crimson banner.
  const duplicateTx = useMemo(
    () =>
      state.telemetry.find(
        (t) => t.action === 'mintInvoice' && t.status === 'Reverted' && t.detail?.startsWith('0x'),
      ),
    [state.telemetry],
  );
  const showDuplicateBanner = Boolean(duplicateTx && duplicateTx.id !== dismissedDupTxId);

  const supplierInvoices = state.invoices.filter((i) => i.supplier === supplierAddress);
  const selectedSupplierActor = findActor(state, supplierAddress);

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
    <section className="grid gap-5 xl:grid-cols-[minmax(380px,460px)_1fr]">
      {/* Mint form */}
      <div className="h-fit rounded-2xl border border-white/10 bg-white/[0.03] p-5">
        <div className="mb-1 flex items-center gap-2">
          <FilePlus2 className="h-5 w-5 text-[#836EF9]" />
          <h2 className="text-base font-semibold text-zinc-50">Fatura Bas (InvoiceNFT)</h2>
        </div>
        <p className="mb-4 text-xs leading-relaxed text-zinc-400">
          Kanonik parmak izi, aynen kontrat tarafında olduğu gibi{' '}
          <span className="font-mono text-zinc-300">keccak256(supplier, buyer, no, tutar, vade)</span>{' '}
          ile hesaplanır.
        </p>

        {showDuplicateBanner && duplicateTx && (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-red-500/60 bg-red-950/60 p-3.5"
          >
            <div className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-400" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold tracking-wide text-red-300">
                  MÜKERER FATURA REDDEDİLDİ (DuplicateInvoiceFingerprint)
                </p>
                <p className="mt-1 break-all font-mono text-[11px] leading-relaxed text-red-200/90">
                  Çakışan hash: {duplicateTx.detail}
                </p>
                <p className="mt-1 text-xs text-red-200/80">
                  Monad kesinliği: ~{duplicateTx.finalityMs}ms · aynı kanonik fatura ikinci kez finanse edilemez.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDismissedDupTxId(duplicateTx.id)}
                className="rounded-md border border-red-400/40 px-2 py-1 text-[11px] text-red-200 hover:bg-red-500/10"
              >
                Kapat
              </button>
            </div>
          </div>
        )}

        <div className="space-y-3.5">
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-zinc-400">Tedarikçi</span>
            <select
              value={supplierAddress}
              onChange={(e) => setSupplierAddress(e.target.value)}
              className="w-full rounded-lg border border-white/10 bg-[#0B0B16] px-3 py-2.5 text-sm text-zinc-100 outline-none focus:border-[#836EF9]"
            >
              {suppliers.map((s) => (
                <option key={s.id} value={s.address}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="mb-1 block text-xs font-medium text-zinc-400">Alıcı DAO</span>
            <select
              value={buyerAddress}
              onChange={(e) => setBuyerAddress(e.target.value)}
              className="w-full rounded-lg border border-white/10 bg-[#0B0B16] px-3 py-2.5 text-sm text-zinc-100 outline-none focus:border-[#836EF9]"
            >
              {buyers.map((b) => (
                <option key={b.id} value={b.address}>
                  {b.label}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="mb-1 block text-xs font-medium text-zinc-400">
              Fatura No <span className="text-zinc-500">(otomatik trim + uppercase)</span>
            </span>
            <input
              value={invoiceNumber}
              onChange={(e) => setInvoiceNumber(e.target.value)}
              placeholder="INV-2026-1042"
              className="w-full rounded-lg border border-white/10 bg-[#0B0B16] px-3 py-2.5 font-mono text-sm text-zinc-100 outline-none focus:border-[#836EF9]"
            />
            <span className="mt-1 block font-mono text-[11px] text-zinc-500">
              Normalize: {normalizedNumber || '—'}
            </span>
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-zinc-400">Tutar (USDC)</span>
              <input
                type="number"
                min="0"
                step="0.01"
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                className="w-full rounded-lg border border-white/10 bg-[#0B0B16] px-3 py-2.5 font-mono text-sm tabular-nums text-zinc-100 outline-none focus:border-[#836EF9]"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-zinc-400">Vade (dueDate)</span>
              <input
                type="datetime-local"
                value={dueLocal}
                onChange={(e) => setDueLocal(e.target.value)}
                className="w-full rounded-lg border border-white/10 bg-[#0B0B16] px-3 py-2.5 text-sm text-zinc-100 outline-none focus:border-[#836EF9]"
              />
            </label>
          </div>

          <div className="rounded-lg border border-white/10 bg-black/40 p-3">
            <p className="mb-1 text-[11px] font-medium tracking-wide text-zinc-400">
              KANONİK PARMAK İZİ · keccak256
            </p>
            {fingerprint ? (
              <p className="break-all font-mono text-[12px] leading-relaxed text-[#B9AEFF]">
                {fingerprint}
              </p>
            ) : (
              <p className="font-mono text-[12px] text-zinc-500">Geçerli girdi bekleniyor…</p>
            )}
            {duplicateInvoice && (
              <p className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-red-300">
                <AlertTriangle className="h-3.5 w-3.5" />
                Bu hash zaten kayıtlı: Fatura #{duplicateInvoice.tokenId} ({duplicateInvoice.status}) —
                mükerrerlik anında yakalanıyor.
              </p>
            )}
            {!duplicateInvoice && fingerprint && (
              <p className="mt-2 flex items-center gap-1.5 text-xs text-emerald-300">
                <Check className="h-3.5 w-3.5" /> Simülasyonda bu parmak izi henüz kayıtlı değil.
              </p>
            )}
            {fingerprint && (
              <button type="button" className="mt-2 text-xs text-violet-300 underline"
                onClick={() => setCheckedHash(fingerprint)}>Parmak izini Testnet’te kontrol et</button>
            )}
            {fingerprint && checkedHash === fingerprint && (
              <ChainFingerprint contracts={contracts} digest={fingerprint} />
            )}
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              disabled={busy || !fingerprint}
              onClick={() => void handleMint()}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-[#836EF9] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#7a63f0] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Zap className="h-4 w-4" />
              Faturayı Bas (Mint InvoiceNFT)
            </button>
            <button
              type="button"
              disabled={busy || !fingerprint}
              onClick={() => void handleMint()}
              title="Aynı formu tekrar gönderir; ilk basımdan sonra mükerrerlik reddini tetikler"
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-red-400/50 bg-red-500/10 px-3.5 py-3 text-sm font-semibold text-red-200 transition hover:bg-red-500/20 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <RotateCcw className="h-4 w-4" />
              Aynı Faturayı Tekrar Dene (Mükerrerlik Testi)
            </button>
          </div>
          {selectedSupplierActor && (
            <p className="text-[11px] text-zinc-500">
              Aktif tedarikçi bakiyesi: {formatUsdc(selectedSupplierActor.usdcBalance)} MockUSDC
            </p>
          )}
        </div>
      </div>

      {/* Supplier invoices */}
      <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-zinc-50">Tedarikçi Faturalarım</h2>
          <span className="text-xs text-zinc-400">
            {supplierAddress ? actorLabel(state, supplierAddress) : ''}
          </span>
        </div>

        {supplierInvoices.length === 0 ? (
          <p className="rounded-lg border border-dashed border-white/10 p-6 text-center text-sm text-zinc-500">
            Bu tedarikçiye ait fatura yok. Soldaki formdan ilk faturayı bas.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead>
                <tr className="border-b border-white/10 text-[11px] uppercase tracking-wide text-zinc-500">
                  <th className="pb-2 pr-3 font-medium">NFT</th>
                  <th className="pb-2 pr-3 font-medium">Fatura No</th>
                  <th className="pb-2 pr-3 font-medium">Tutar</th>
                  <th className="pb-2 pr-3 font-medium">Vade</th>
                  <th className="pb-2 pr-3 font-medium">Durum</th>
                  <th className="pb-2 pr-3 font-medium">NFT Sahibi</th>
                  <th className="pb-2 pr-3 font-medium">Kanonik Hash</th>
                  <th className="pb-2 font-medium">Aksiyon</th>
                </tr>
              </thead>
              <tbody>
                {supplierInvoices.map((invoice: InvoiceRecord) => {
                  const auction = invoice.auctionId
                    ? state.auctions.find((a) => a.id === invoice.auctionId)
                    : undefined;
                  const bidCount = auction?.bids.length ?? 0;
                  return (
                    <tr key={invoice.id} className="border-b border-white/[0.06] align-top">
                      <td className="py-3 pr-3 font-mono text-zinc-200">#{invoice.tokenId}</td>
                      <td className="py-3 pr-3 font-mono text-[13px] text-zinc-200">
                        {invoice.invoiceNumber}
                      </td>
                      <td className="py-3 pr-3 font-mono tabular-nums text-zinc-100">
                        {formatUsdc(invoice.amountUsdc)}
                      </td>
                      <td className="py-3 pr-3 text-zinc-300">{formatDateTime(invoice.dueDate)}</td>
                      <td className="py-3 pr-3">
                        <StatusBadge status={invoice.status} />
                      </td>
                      <td className="max-w-[180px] py-3 pr-3 text-[12px] leading-snug text-zinc-300">
                        {actorLabel(state, invoice.nftOwner)}
                      </td>
                      <td className="py-3 pr-3">
                        <button
                          type="button"
                          onClick={() => void copyHash(invoice.canonicalHash)}
                          title="Hash'i kopyala"
                          className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#B9AEFF] hover:text-white"
                        >
                          {copiedHash === invoice.canonicalHash ? (
                            <Check className="h-3.5 w-3.5 text-emerald-300" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                          {shortHash(invoice.canonicalHash)}
                        </button>
                      </td>
                      <td className="py-3">
                        <div className="flex flex-col items-start gap-1.5">
                          {invoice.status === 'Verified' && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void onStartAuction(invoice.id)}
                              className="inline-flex items-center gap-1.5 rounded-md bg-[#836EF9] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#7a63f0] disabled:opacity-40"
                            >
                              <Gavel className="h-3.5 w-3.5" />
                              Ters Açık Artırma Başlat
                            </button>
                          )}
                          {invoice.status === 'InAuction' && (
                            <button
                              type="button"
                              disabled={busy || bidCount === 0}
                              onClick={() => void onFinalizeAuction(invoice.id)}
                              className="inline-flex items-center gap-1.5 rounded-md bg-emerald-500/90 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-40"
                            >
                              <Zap className="h-3.5 w-3.5" />
                              Erken Sonlandır &amp; Fonla (finalizeAuction)
                              {bidCount > 0 ? ` · ${bidCount} teklif` : ''}
                            </button>
                          )}
                          {invoice.status === 'Pending' && (
                            <span className="text-[11px] text-amber-300/90">Alıcı DAO onayı bekleniyor</span>
                          )}
                          {invoice.status === 'Financed' && (
                            <span className="text-[11px] text-emerald-300/90">Fonlandı — ödeme Alıcı DAO&apos;dan</span>
                          )}
                          {invoice.status === 'Settled' && (
                            <span className="text-[11px] text-zinc-400">Ödeme tamamlandı</span>
                          )}
                          {invoice.status === 'Defaulted' && (
                            <span className="text-[11px] text-red-300">Temerrüt — DAO kara listede</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
