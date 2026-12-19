'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  Ban,
  FastForward,
  Gavel,
  Landmark,
  ShieldAlert,
  Timer,
  TrendingDown,
} from 'lucide-react';
import {
  actorLabel,
  formatCountdown,
  formatDateTime,
  formatUsdc,
  getCreditTierInfo,
  MAINNET_GRACE_PERIOD_SEC,
  MIN_DISCOUNT_BPS,
} from './demoStore';
import type { AuctionRecord, BidEntry, InvoiceRecord, TrustInvoiceState } from './types';

function impliedAprPercent(auction: AuctionRecord, invoice: InvoiceRecord | undefined, discountBps: number): number | null {
  if (!invoice) return null;
  const days = Math.max(1, (invoice.dueDate - invoice.createdAt) / 86400);
  const discountFraction = discountBps / 10000;
  if (discountFraction <= 0) return null;
  return (discountFraction / days) * 365 * 100;
}

function AuctionCard({
  state,
  auction,
  nowSec,
  financierAddress,
  busy,
  onPlaceBid,
}: {
  state: TrustInvoiceState;
  auction: AuctionRecord;
  nowSec: number;
  financierAddress: string;
  busy: boolean;
  onPlaceBid: (auctionId: string, discountBps: number) => Promise<void>;
}) {
  const invoice = state.invoices.find((i) => i.id === auction.invoiceId);
  const bestBid: BidEntry | undefined =
    auction.bids.length > 0
      ? auction.bids.reduce((b, cur) => (cur.discountBps < b.discountBps ? cur : b))
      : undefined;
  const defaultDiscount = bestBid ? Math.max(MIN_DISCOUNT_BPS, bestBid.discountBps - 25) : 500;

  const [discountInput, setDiscountInput] = useState<string>(String(defaultDiscount));
  const discountBps = Math.round(Number(discountInput));
  const validDiscount = Number.isFinite(discountBps) && discountBps >= MIN_DISCOUNT_BPS && discountBps < 10000;
  const netPayout = validDiscount
    ? Math.round(auction.faceValueUsdc * (1 - discountBps / 10000) * 100) / 100
    : 0;
  const apr = validDiscount ? impliedAprPercent(auction, invoice, discountBps) : null;

  const secondsLeft = auction.endsAt - nowSec;
  const bidderActor = state.actors.find((a) => a.address === financierAddress);

  function setDiscount(value: number) {
    setDiscountInput(String(Math.max(MIN_DISCOUNT_BPS, Math.round(value))));
  }

  return (
    <article className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-mono text-sm text-zinc-100">
            Fatura #{auction.tokenId}
            {invoice ? <span className="text-zinc-400"> · {invoice.invoiceNumber}</span> : null}
          </p>
          <p className="mt-0.5 text-xs text-zinc-400">
            {invoice ? `${actorLabel(state, invoice.supplier)} → ${actorLabel(state, invoice.buyer)}` : ''}
          </p>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
            auction.status === 'Open'
              ? 'border-violet-400/50 bg-violet-400/10 text-violet-200'
              : 'border-emerald-400/40 bg-emerald-400/10 text-emerald-300'
          }`}
        >
          <Timer className="h-3.5 w-3.5" />
          {auction.status === 'Open'
            ? `Canlı · bitişe ${formatCountdown(secondsLeft)}`
            : 'Finalized'}
        </span>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2 text-center sm:grid-cols-4">
        <div className="rounded-lg bg-black/30 px-2 py-2.5">
          <p className="text-[10px] uppercase tracking-wide text-zinc-500">Yüz Değeri</p>
          <p className="mt-0.5 font-mono text-sm tabular-nums text-zinc-50">
            {formatUsdc(auction.faceValueUsdc)}
          </p>
        </div>
        <div className="rounded-lg bg-black/30 px-2 py-2.5">
          <p className="text-[10px] uppercase tracking-wide text-zinc-500">En İyi İskonto</p>
          <p className="mt-0.5 font-mono text-sm tabular-nums text-[#C4B8FF]">
            {bestBid ? `${bestBid.discountBps} bps` : '—'}
          </p>
        </div>
        <div className="rounded-lg bg-black/30 px-2 py-2.5">
          <p className="text-[10px] uppercase tracking-wide text-zinc-500">Net Ödeme</p>
          <p className="mt-0.5 font-mono text-sm tabular-nums text-zinc-50">
            {bestBid ? formatUsdc(bestBid.netPayoutUsdc) : formatUsdc(auction.faceValueUsdc)}
          </p>
        </div>
        <div className="rounded-lg bg-black/30 px-2 py-2.5">
          <p className="text-[10px] uppercase tracking-wide text-zinc-500">İçsel APR</p>
          <p className="mt-0.5 font-mono text-sm tabular-nums text-zinc-50">
            {bestBid && invoice
              ? `%${(impliedAprPercent(auction, invoice, bestBid.discountBps) ?? 0).toFixed(1)}`
              : '—'}
          </p>
        </div>
      </div>

      {/* Bid ladder */}
      <div className="mt-4">
        <p className="mb-2 text-[11px] font-medium uppercase tracking-wide text-zinc-500">
          Teklif Merdiveni {auction.bids.length > 0 ? `(${auction.bids.length})` : ''}
        </p>
        {auction.bids.length === 0 ? (
          <p className="rounded-lg border border-dashed border-white/10 p-3 text-center text-xs text-zinc-500">
            Henüz teklif yok — ilk teklifi sen ver.
          </p>
        ) : (
          <ul className="space-y-1.5">
            {[...auction.bids].reverse().map((bid) => {
              const refundedByLaterBid = auction.bids.some(
                (later) => later.refundedPreviousBidder === bid.bidder && later.timestamp >= bid.timestamp,
              );
              const isBest = bestBid?.id === bid.id;
              return (
                <li
                  key={bid.id}
                  className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs ${
                    isBest
                      ? 'border-[#836EF9]/50 bg-[#836EF9]/10'
                      : 'border-white/[0.07] bg-black/25'
                  }`}
                >
                  <span className="min-w-0">
                    <span className="font-medium text-zinc-100">{bid.bidderLabel}</span>
                    <span className="ml-2 font-mono tabular-nums text-zinc-300">
                      {bid.discountBps} bps · {formatUsdc(bid.netPayoutUsdc)}
                    </span>
                  </span>
                  <span className="flex items-center gap-1.5">
                    {refundedByLaterBid && (
                      <span
                        className="rounded-full border border-emerald-400/40 bg-emerald-400/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-300"
                        title="Sonraki blokta USDC'si anında iade edildi"
                      >
                        Anlık İade
                      </span>
                    )}
                    {isBest && auction.status === 'Open' && (
                      <span className="rounded-full bg-[#836EF9] px-2 py-0.5 text-[10px] font-semibold text-white">
                        En İyi
                      </span>
                    )}
                    <span className="font-mono tabular-nums text-zinc-500">~{bid.finalityMs}ms</span>
                  </span>
                </li>
              );
            })}
          </ul>
        )}
        {auction.bids.some((b) => b.refundedAmountUsdc) && (
          <p className="mt-2 text-[11px] text-emerald-300/90">
            Önceki teklif sahibine USDC anında iade edildi (aynı blok, escrow kilidi açıldı).
          </p>
        )}
      </div>

      {/* Bidding form */}
      {auction.status === 'Open' && (
        <div className="mt-4 border-t border-white/[0.07] pt-4">
          <p className="mb-2 text-xs text-zinc-400">
            Aktif finansör:{' '}
            <span className="font-medium text-zinc-100">
              {bidderActor?.label ?? 'Finansör seç'}
            </span>
            {bidderActor ? (
              <span className="ml-1 font-mono tabular-nums text-zinc-400">
                · bakiye {formatUsdc(bidderActor.usdcBalance)}
              </span>
            ) : null}
          </p>
          <div className="flex flex-wrap items-end gap-2">
            <label className="block">
              <span className="mb-1 block text-[11px] text-zinc-500">İskonto (bps)</span>
              <input
                type="number"
                min={MIN_DISCOUNT_BPS}
                step="1"
                value={discountInput}
                onChange={(e) => setDiscountInput(e.target.value)}
                className="w-28 rounded-lg border border-white/10 bg-[#0B0B16] px-3 py-2.5 font-mono text-sm tabular-nums text-zinc-100 outline-none focus:border-[#836EF9]"
              />
            </label>
            <div className="flex gap-1.5">
              <button
                type="button"
                disabled={busy || !bestBid}
                onClick={() => bestBid && setDiscount(bestBid.discountBps - 25)}
                className="rounded-md border border-white/15 px-2.5 py-2.5 font-mono text-xs text-zinc-200 hover:border-[#836EF9] disabled:opacity-40"
              >
                −25 bps
              </button>
              <button
                type="button"
                disabled={busy || !bestBid}
                onClick={() => bestBid && setDiscount(bestBid.discountBps - 50)}
                className="rounded-md border border-white/15 px-2.5 py-2.5 font-mono text-xs text-zinc-200 hover:border-[#836EF9] disabled:opacity-40"
              >
                −50 bps
              </button>
            </div>
            <div className="ml-auto text-right text-xs leading-relaxed text-zinc-400">
              <p>
                Net ödeme:{' '}
                <span className="font-mono tabular-nums text-zinc-100">{formatUsdc(netPayout)}</span>
              </p>
              <p>
                İçsel APR:{' '}
                <span className="font-mono tabular-nums text-zinc-100">
                  {apr !== null ? `%${apr.toFixed(1)}` : '—'}
                </span>
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={busy || !validDiscount || secondsLeft <= 0}
            onClick={() => void onPlaceBid(auction.id, discountBps)}
            className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#836EF9] px-4 py-3 text-sm font-semibold text-white hover:bg-[#7a63f0] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <TrendingDown className="h-4 w-4" />
            Daha Düşük İskonto Teklifi Ver (placeBid)
          </button>
          {bestBid && discountBps >= bestBid.discountBps ? (
            <p className="mt-2 text-[11px] text-amber-300">
              Teklifin mevcut en iyi {bestBid.discountBps} bps&apos;den kesinlikle düşük olmalı.
            </p>
          ) : null}
        </div>
      )}
    </article>
  );
}

export interface FinancierPanelProps {
  state: TrustInvoiceState;
  nowSec: number;
  activeActorAddress: string;
  busy: boolean;
  onPlaceBid: (auctionId: string, discountBps: number) => Promise<void>;
  onReportDefault: (invoiceId: string) => Promise<void>;
  onFastForwardDefault: (invoiceId: string) => Promise<void>;
}

export function FinancierPanel({
  state,
  nowSec,
  activeActorAddress,
  busy,
  onPlaceBid,
  onReportDefault,
  onFastForwardDefault,
}: FinancierPanelProps) {
  const financiers = state.actors.filter((a) => a.role === 'financier');
  const defaultFinancier =
    financiers.find((a) => a.address === activeActorAddress) ?? financiers[0];

  const [financierAddress, setFinancierAddress] = useState<string>(defaultFinancier?.address ?? '');

  useEffect(() => {
    const active = state.actors.find(
      (a) => a.address === activeActorAddress && a.role === 'financier',
    );
    if (active) setFinancierAddress(active.address);
  }, [activeActorAddress, state.actors]);

  const buyer = state.buyer;
  const tier = getCreditTierInfo(buyer);
  const remainingUsdc = Math.max(0, tier.limitUsdc - buyer.creditUsedUsdc);

  const openAuctions = useMemo(
    () => state.auctions.filter((a) => a.status === 'Open'),
    [state.auctions],
  );

  const ownedFinanced = state.invoices.filter(
    (i) => i.status === 'Financed' && i.nftOwner === financierAddress,
  );

  return (
    <section className="space-y-5">
      {/* Buyer mini reputation */}
      <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Landmark className="h-5 w-5 text-[#836EF9]" />
            <h2 className="text-sm font-semibold text-zinc-50">
              Alıcı DAO İtibarı — {buyer.name}
            </h2>
          </div>
          <label className="flex items-center gap-2 text-xs text-zinc-400">
            Teklif veren aktör
            <select
              value={financierAddress}
              onChange={(e) => setFinancierAddress(e.target.value)}
              className="rounded-lg border border-white/10 bg-[#0B0B16] px-2.5 py-2 text-xs text-zinc-100 outline-none focus:border-[#836EF9]"
            >
              {financiers.map((f) => (
                <option key={f.id} value={f.address}>
                  {f.label} · {formatUsdc(f.usdcBalance)}
                </option>
              ))}
            </select>
          </label>
        </div>

        {buyer.blacklisted ? (
          <div className="mt-3 flex items-center gap-2 rounded-lg border border-red-500/50 bg-red-950/50 px-3 py-2.5">
            <Ban className="h-4 w-4 text-red-400" />
            <p className="text-xs font-bold text-red-300">
              KARA LİSTEDE — Limit: $0 · Yeni fonlama yapılamaz
            </p>
          </div>
        ) : null}

        <div className="mt-4 grid grid-cols-2 gap-2 text-center md:grid-cols-5">
          <div className="rounded-lg bg-black/30 px-2 py-2.5">
            <p className="text-[10px] uppercase tracking-wide text-zinc-500">Snapshot TWAB (MVP)</p>
            <p className="mt-0.5 font-mono text-sm tabular-nums text-zinc-50">
              {formatUsdc(buyer.snapshotTwabUsdc)}
            </p>
          </div>
          <div className="rounded-lg bg-black/30 px-2 py-2.5">
            <p className="text-[10px] uppercase tracking-wide text-zinc-500">Tier</p>
            <p className="mt-0.5 font-mono text-sm tabular-nums text-[#C4B8FF]">{tier.label}</p>
          </div>
          <div className="rounded-lg bg-black/30 px-2 py-2.5">
            <p className="text-[10px] uppercase tracking-wide text-zinc-500">Aktif Limit</p>
            <p className="mt-0.5 font-mono text-sm tabular-nums text-zinc-50">
              {formatUsdc(tier.limitUsdc)}
            </p>
          </div>
          <div className="rounded-lg bg-black/30 px-2 py-2.5">
            <p className="text-[10px] uppercase tracking-wide text-zinc-500">Kalan Limit</p>
            <p className="mt-0.5 font-mono text-sm tabular-nums text-zinc-50">
              {formatUsdc(remainingUsdc)}
            </p>
          </div>
          <div className="rounded-lg bg-black/30 px-2 py-2.5">
            <p className="text-[10px] uppercase tracking-wide text-zinc-500">Ödeme Geçmişi</p>
            <p className="mt-0.5 font-mono text-sm tabular-nums text-zinc-50">
              {buyer.settledCount} ödeme · {buyer.uniqueSuppliers} unique tedarikçi
            </p>
          </div>
        </div>
      </div>

      {/* Live auctions */}
      <div>
        <div className="mb-3 flex items-center gap-2">
          <Gavel className="h-5 w-5 text-[#836EF9]" />
          <h2 className="text-base font-semibold text-zinc-50">Canlı Ters Açık Artırmalar</h2>
          <span className="rounded-full border border-white/10 px-2 py-0.5 text-[11px] text-zinc-400">
            {openAuctions.length} aktif
          </span>
        </div>
        {openAuctions.length === 0 ? (
          <p className="rounded-xl border border-dashed border-white/10 p-6 text-center text-sm text-zinc-500">
            Aktif açık artırma yok. Tedarikçi panelinden Verified bir fatura için artırma başlat.
          </p>
        ) : (
          <div className="grid gap-5 xl:grid-cols-2">
            {openAuctions.map((auction) => {
              const best = auction.bids.reduce<BidEntry | undefined>(
                (acc, cur) => (!acc || cur.discountBps < acc.discountBps ? cur : acc),
                undefined,
              );
              return (
                <AuctionCard
                  key={`${auction.id}-${best?.discountBps ?? 'none'}`}
                  state={state}
                  auction={auction}
                  nowSec={nowSec}
                  financierAddress={financierAddress}
                  busy={busy}
                  onPlaceBid={onPlaceBid}
                />
              );
            })}
          </div>
        )}
      </div>

      {/* Portfolio & default protection */}
      <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
        <h2 className="text-base font-semibold text-zinc-50">Finansör Portföyü &amp; Temerrüt Koruması</h2>
        <p className="mt-1 text-xs leading-relaxed text-zinc-400">
          Testnet demoda <span className="font-mono text-zinc-200">gracePeriod: 30s</span> — vadeden{' '}
          {30} saniye sonra temerrüt bildirilebilir. Mainnet değeri{' '}
          <span className="font-mono text-zinc-200">
            7 days ({MAINNET_GRACE_PERIOD_SEC.toLocaleString('tr-TR')} sn)
          </span>{' '}
          olacaktır.
        </p>

        {ownedFinanced.length === 0 ? (
          <p className="mt-4 rounded-lg border border-dashed border-white/10 p-5 text-center text-sm text-zinc-500">
            Bu finansöre ait Financed fatura yok. Bir açık artırmayı kazanarak portföye ekle.
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            {ownedFinanced.map((invoice: InvoiceRecord) => {
              const defaultAt = invoice.dueDate + invoice.gracePeriodSec;
              const canReport = nowSec >= defaultAt;
              const secondsToDue = invoice.dueDate - nowSec;
              return (
                <article
                  key={invoice.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-black/30 p-4"
                >
                  <div className="min-w-0">
                    <p className="font-mono text-sm text-zinc-100">
                      #{invoice.tokenId} · {invoice.invoiceNumber} · {formatUsdc(invoice.amountUsdc)}
                    </p>
                    <p className="mt-0.5 text-xs text-zinc-400">
                      Alıcı: {actorLabel(state, invoice.buyer)}
                    </p>
                    <p className="mt-1 text-xs tabular-nums text-zinc-300">
                      Vade: {formatDateTime(invoice.dueDate)}
                      {secondsToDue > 0
                        ? ` · vadeye ${formatCountdown(secondsToDue)}`
                        : ` · grace ${invoice.gracePeriodSec}sn içinde temerrüt bildirilebilir`}
                      {' · '}
                      <span className="text-zinc-500">
                        temerrüt eşiği: {formatDateTime(defaultAt)} (grace {invoice.gracePeriodSec}sn
                        demo / 7 days mainnet)
                      </span>
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void onFastForwardDefault(invoice.id)}
                      className="inline-flex items-center gap-1.5 rounded-md border border-amber-400/50 bg-amber-400/10 px-3 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-400/20 disabled:opacity-40"
                    >
                      <FastForward className="h-3.5 w-3.5" />
                      Demo: Vade + 30s İleri Sar
                    </button>
                    <button
                      type="button"
                      disabled={busy || !canReport}
                      title={
                        canReport
                          ? 'Vade + gracePeriod doldu — temerrüt bildir'
                          : 'Önce vade + gracePeriod dolmalı (demo: 30sn ileri sar)'}
                      onClick={() => void onReportDefault(invoice.id)}
                      className="inline-flex items-center gap-1.5 rounded-md bg-red-500/90 px-3 py-2 text-xs font-semibold text-white hover:bg-red-500 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <ShieldAlert className="h-3.5 w-3.5" />
                      Temerrüt Bildir (reportDefault)
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
