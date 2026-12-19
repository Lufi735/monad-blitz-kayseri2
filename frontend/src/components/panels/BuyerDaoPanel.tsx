'use client';

import { Ban, CheckCircle2, ShieldAlert, Wallet } from 'lucide-react';
import { Button, BuyerReputationCard, GlassCard } from '../ui';
import {
  actorLabel,
  formatCountdown,
  formatDateTime,
  formatUsdc,
  getCreditTierInfo,
} from './demoStore';
import type { InvoiceRecord, TrustInvoiceState } from './types';

export interface BuyerDaoPanelProps {
  state: TrustInvoiceState;
  nowSec: number;
  busy: boolean;
  onVerify: (invoiceId: string) => Promise<void>;
  onSettle: (invoiceId: string) => Promise<void>;
}

export function BuyerDaoPanel({ state, nowSec, busy, onVerify, onSettle }: BuyerDaoPanelProps) {
  const buyer = state.buyer;
  const tier = getCreditTierInfo(buyer);
  const limitUsdc = tier.limitUsdc;

  const pendingInvoices = state.invoices.filter(
    (i) => i.buyer === buyer.address && i.status === 'Pending',
  );
  const financedInvoices = state.invoices.filter(
    (i) => i.buyer === buyer.address && i.status === 'Financed',
  );

  function isWithinLimit(invoice: InvoiceRecord): boolean {
    return !buyer.blacklisted && buyer.creditUsedUsdc + invoice.amountUsdc <= limitUsdc;
  }

  return (
    <section className="space-y-4">
      <BuyerReputationCard
        name={buyer.name}
        address={buyer.address}
        snapshotTwabUsdc={buyer.snapshotTwabUsdc}
        creditLimitUsdc={limitUsdc}
        creditUsedUsdc={buyer.creditUsedUsdc}
        tier={tier.tier}
        ratePercent={tier.ratePercent}
        settledCount={buyer.settledCount}
        uniqueSuppliers={buyer.uniqueSuppliers}
        isBlacklisted={buyer.blacklisted}
      />

      <GlassCard variant="violet" className="px-4 py-3">
        <p className="flex flex-wrap items-center gap-2 text-xs text-slate-200">
          <ShieldAlert className="h-4 w-4 shrink-0 text-amber-300" />
          <strong className="font-bold text-white">Wash Factoring Koruması:</strong>
          <span>Tier 2 (≥2 ödeme, ≥2 tedarikçi) · Tier 3 (≥5 ödeme, ≥3 tedarikçi)</span>
        </p>
      </GlassCard>

      <div className="grid gap-4 xl:grid-cols-2">
        {/* Pending */}
        <GlassCard>
          <div className="mb-4 flex items-center justify-between">
            <h3 className="heading-display text-xl font-extrabold text-white">
              Bekleyen Faturalar
            </h3>
            <span className="font-mono text-xs font-bold text-[#cbe9fd]">
              {pendingInvoices.length} adet
            </span>
          </div>

          {pendingInvoices.length === 0 ? (
            <p className="rounded-xl border border-dashed border-white/15 bg-black/25 p-5 text-center text-sm text-slate-400">
              Onay bekleyen fatura yok.
            </p>
          ) : (
            <div className="space-y-3">
              {pendingInvoices.map((invoice) => {
                const withinLimit = isWithinLimit(invoice);
                return (
                  <article
                    key={invoice.id}
                    className="rounded-xl border border-[#cbe9fd]/15 bg-black/35 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-mono text-sm font-bold text-white">
                          #{invoice.tokenId} · {invoice.invoiceNumber}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-300">
                          {actorLabel(state, invoice.supplier)} · {formatDateTime(invoice.dueDate)}
                        </p>
                      </div>
                      <p className="font-mono text-base font-bold tabular-nums text-[#cbe9fd]">
                        {formatUsdc(invoice.amountUsdc)}
                      </p>
                    </div>
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                          withinLimit
                            ? 'border-emerald-400/45 bg-emerald-500/15 text-emerald-200'
                            : 'border-red-400/50 bg-red-500/15 text-red-200'
                        }`}
                      >
                        {withinLimit ? (
                          <>
                            <CheckCircle2 className="h-3.5 w-3.5" /> Limit Uygun
                          </>
                        ) : (
                          <>
                            <Ban className="h-3.5 w-3.5" /> Limit Aşıldı
                          </>
                        )}
                      </span>
                      <Button
                        variant="primary"
                        size="sm"
                        disabled={busy}
                        onClick={() => void onVerify(invoice.id)}
                      >
                        Onayla (Verified)
                      </Button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </GlassCard>

        {/* Financed */}
        <GlassCard>
          <div className="mb-4 flex items-center justify-between">
            <h3 className="heading-display text-xl font-extrabold text-white">
              Finanse Edilmiş Faturalar
            </h3>
            <span className="font-mono text-xs font-bold text-[#cbe9fd]">
              {financedInvoices.length} adet
            </span>
          </div>

          {financedInvoices.length === 0 ? (
            <p className="rounded-xl border border-dashed border-white/15 bg-black/25 p-5 text-center text-sm text-slate-400">
              Finanse edilmiş fatura yok.
            </p>
          ) : (
            <div className="space-y-3">
              {financedInvoices.map((invoice) => {
                const secondsToDue = invoice.dueDate - nowSec;
                const secondsToDefault = invoice.dueDate + invoice.gracePeriodSec - nowSec;
                return (
                  <article
                    key={invoice.id}
                    className="rounded-xl border border-[#cbe9fd]/15 bg-black/35 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-mono text-sm font-bold text-white">
                          #{invoice.tokenId} · {invoice.invoiceNumber}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-300">
                          NFT Sahibi: {actorLabel(state, invoice.nftOwner)} ·{' '}
                          {secondsToDue > 0
                            ? `${formatCountdown(secondsToDue)} kaldı`
                            : `${formatCountdown(secondsToDefault)} grace`}
                        </p>
                      </div>
                      <p className="font-mono text-base font-bold tabular-nums text-[#cbe9fd]">
                        {formatUsdc(invoice.amountUsdc)}
                      </p>
                    </div>
                    <Button
                      variant="primary"
                      size="md"
                      disabled={busy}
                      onClick={() => void onSettle(invoice.id)}
                      leftIcon={<Wallet className="h-4 w-4" />}
                      className="mt-3 w-full"
                    >
                      Vade Öde (settleInvoice)
                    </Button>
                  </article>
                );
              })}
            </div>
          )}
        </GlassCard>
      </div>
    </section>
  );
}
