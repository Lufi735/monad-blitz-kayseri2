'use client';

import { Ban, CheckCircle2, Landmark, ShieldAlert, Wallet } from 'lucide-react';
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
  const remainingUsdc = Math.max(0, limitUsdc - buyer.creditUsedUsdc);
  const usedRatio = limitUsdc > 0 ? Math.min(1, buyer.creditUsedUsdc / limitUsdc) : 1;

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
    <section className="space-y-5">
      {/* Treasury & credit hero */}
      <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <Landmark className="h-5 w-5 text-[#836EF9]" />
              <h2 className="text-base font-semibold text-zinc-50">
                {buyer.name} — Treasury &amp; Kredi İtibarı
              </h2>
            </div>
            <p className="mt-1 text-xs text-zinc-400">
              snapshot TWAB girdisi, ReputationRegistry kredi limitini belirler.
            </p>
          </div>
          <div className="text-right">
            <p className="font-mono text-2xl font-semibold tabular-nums text-zinc-50">
              {formatUsdc(buyer.snapshotTwabUsdc)}
            </p>
            <p className="mt-0.5">
              <span className="rounded-full border border-[#836EF9]/50 bg-[#836EF9]/15 px-2 py-0.5 text-[11px] font-semibold text-[#C4B8FF]">
                Snapshot TWAB (MVP)
              </span>
            </p>
          </div>
        </div>

        {buyer.blacklisted && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-red-500/60 bg-red-950/60 px-4 py-3">
            <Ban className="h-5 w-5 shrink-0 text-red-400" />
            <p className="text-sm font-bold tracking-wide text-red-300">
              KARA LİSTEDE — Limit: $0
            </p>
            <p className="text-xs text-red-200/80">
              Temerrüt sonrası yeni fatura onaylanamaz / fonlanamaz.
            </p>
          </div>
        )}

        <div className="mt-5 grid gap-4 md:grid-cols-4">
          <div className="rounded-xl border border-white/10 bg-black/30 p-3.5">
            <p className="text-[11px] uppercase tracking-wide text-zinc-500">Aktif Limit</p>
            <p className="mt-1 font-mono text-lg tabular-nums text-zinc-50">{formatUsdc(limitUsdc)}</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {[1, 2, 3].map((t) => (
                <span
                  key={t}
                  className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                    tier.tier === t
                      ? 'border-[#836EF9] bg-[#836EF9]/20 text-white'
                      : 'border-white/10 text-zinc-500'
                  }`}
                >
                  Tier {t}: %{[2, 8, 20][t - 1]}
                </span>
              ))}
              {buyer.blacklisted && (
                <span className="rounded-full border border-red-500/60 bg-red-500/15 px-2 py-0.5 text-[11px] font-semibold text-red-300">
                  Kara Liste: %0
                </span>
              )}
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-black/30 p-3.5 md:col-span-2">
            <div className="flex items-baseline justify-between">
              <p className="text-[11px] uppercase tracking-wide text-zinc-500">Kullanılan / Kalan Limit</p>
              <p className="font-mono text-xs tabular-nums text-zinc-300">
                {formatUsdc(buyer.creditUsedUsdc)} / {formatUsdc(remainingUsdc)} kalan
              </p>
            </div>
            <div className="mt-2.5 h-2.5 overflow-hidden rounded-full bg-white/10">
              <div
                className={`h-full rounded-full ${buyer.blacklisted ? 'bg-red-500' : 'bg-[#836EF9]'}`}
                style={{ width: `${Math.round(usedRatio * 100)}%` }}
              />
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-zinc-500">
              Limit, her fonlamada (listeleme + finalize) iki kez kontrol edilir — eşzamanlı açık
              artırmalar limiti aşamaz.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4 md:grid-cols-1 lg:grid-cols-2">
            <div className="rounded-xl border border-white/10 bg-black/30 p-3.5">
              <p className="text-[11px] uppercase tracking-wide text-zinc-500">Settled Count</p>
              <p className="mt-1 font-mono text-2xl tabular-nums text-zinc-50">{buyer.settledCount}</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-black/30 p-3.5">
              <p className="text-[11px] uppercase tracking-wide text-zinc-500">Unique Suppliers</p>
              <p className="mt-1 font-mono text-2xl tabular-nums text-zinc-50">{buyer.uniqueSuppliers}</p>
            </div>
          </div>
        </div>

        <div className="mt-4 flex items-start gap-2 rounded-xl border border-amber-400/30 bg-amber-400/[0.07] p-3.5">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
          <p className="text-xs leading-relaxed text-amber-100/90">
            <span className="font-semibold">Wash Factoring Koruması:</span> aynı tedarikçiyle tekrar
            yapılan ödemeler <span className="font-mono">settledCount</span>&apos;u artırır ancak{' '}
            <span className="font-mono">uniqueSuppliers</span>&apos;u artırmaz. Tier yükselmesi için
            gerçekten yeni tedarikçilerle sağlıklı ödeme geçmişi gerekir (Tier 2: ≥1 ödeme + ≥1 unique ·
            Tier 3: ≥3 ödeme + ≥2 unique).
          </p>
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        {/* Pending */}
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
          <h3 className="mb-1 text-sm font-semibold text-zinc-50">Bekleyen Faturalar</h3>
          <p className="mb-4 text-xs text-zinc-400">
            Onay, faturayı Verified yapar ve açık artırmanın önünü açar.
          </p>
          {pendingInvoices.length === 0 ? (
            <p className="rounded-lg border border-dashed border-white/10 p-5 text-center text-sm text-zinc-500">
              Onay bekleyen fatura yok. Tedarikçi panelinden yeni fatura bas.
            </p>
          ) : (
            <div className="space-y-3">
              {pendingInvoices.map((invoice) => {
                const withinLimit = isWithinLimit(invoice);
                return (
                  <article
                    key={invoice.id}
                    className="rounded-xl border border-white/10 bg-black/30 p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="font-mono text-sm text-zinc-100">
                          #{invoice.tokenId} · {invoice.invoiceNumber}
                        </p>
                        <p className="mt-0.5 text-xs text-zinc-400">
                          {actorLabel(state, invoice.supplier)} · vade {formatDateTime(invoice.dueDate)}
                        </p>
                      </div>
                      <p className="font-mono text-base tabular-nums text-zinc-50">
                        {formatUsdc(invoice.amountUsdc)}
                      </p>
                    </div>
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                          withinLimit
                            ? 'border-emerald-400/40 bg-emerald-400/10 text-emerald-300'
                            : 'border-red-400/50 bg-red-400/10 text-red-300'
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
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void onVerify(invoice.id)}
                        className="rounded-md bg-[#836EF9] px-3 py-2 text-xs font-semibold text-white hover:bg-[#7a63f0] disabled:opacity-40"
                      >
                        Faturayı Onayla (Verified)
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>

        {/* Financed */}
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
          <h3 className="mb-1 text-sm font-semibold text-zinc-50">Finanse Edilmiş Faturalar</h3>
          <p className="mb-4 text-xs text-zinc-400">
            Vade ödemesi doğrudan güncel NFT sahibine (finansöre) gider — ara yok, bekleme yok.
          </p>
          {financedInvoices.length === 0 ? (
            <p className="rounded-lg border border-dashed border-white/10 p-5 text-center text-sm text-zinc-500">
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
                    className="rounded-xl border border-white/10 bg-black/30 p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="font-mono text-sm text-zinc-100">
                          #{invoice.tokenId} · {invoice.invoiceNumber}
                        </p>
                        <p className="mt-0.5 text-xs text-zinc-400">
                          {actorLabel(state, invoice.supplier)}
                        </p>
                      </div>
                      <p className="font-mono text-base tabular-nums text-zinc-50">
                        {formatUsdc(invoice.amountUsdc)}
                      </p>
                    </div>
                    <dl className="mt-3 grid grid-cols-2 gap-2 text-xs">
                      <div className="rounded-lg bg-white/[0.04] px-2.5 py-2">
                        <dt className="text-zinc-500">Ödeme kime gidiyor (NFT sahibi)</dt>
                        <dd className="mt-0.5 font-medium text-zinc-100">
                          {actorLabel(state, invoice.nftOwner)}
                        </dd>
                      </div>
                      <div className="rounded-lg bg-white/[0.04] px-2.5 py-2">
                        <dt className="text-zinc-500">Vade</dt>
                        <dd className="mt-0.5 font-medium tabular-nums text-zinc-100">
                          {formatDateTime(invoice.dueDate)}
                          {secondsToDue > 0
                            ? ` · ${formatCountdown(secondsToDue)} kaldı`
                            : ` · ${formatCountdown(secondsToDefault)} içinde grace`}
                        </dd>
                      </div>
                    </dl>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void onSettle(invoice.id)}
                      className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-500/90 px-3 py-2.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-40"
                    >
                      <Wallet className="h-4 w-4" />
                      Vade Ödemesi Yap (settleInvoice)
                    </button>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
