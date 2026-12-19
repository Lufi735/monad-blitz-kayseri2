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
import { Button, GlassCard } from '../ui';
import {
  actorLabel,
  formatCountdown,
  formatDateTime,
  formatUsdc,
  getCreditTierInfo,
  MIN_DISCOUNT_BPS,
} from './demoStore';
import type { AuctionRecord, BidEntry, InvoiceRecord, TrustInvoiceState } from './types';

function impliedAprPercent(
  auction: AuctionRecord,
  invoice: InvoiceRecord | undefined,
  discountBps: number,
): number | null {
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
  const validDiscount =
    Number.isFinite(discountBps) && discountBps >= MIN_DISCOUNT_BPS && discountBps < 10000;
  const netPayout = validDiscount
    ? Math.round(auction.faceValueUsdc * (1 - discountBps / 10000) * 100) / 100
    : 0;
  const apr = validDiscount ? impliedAprPercent(auction, invoice, discountBps) : null;

  const secondsLeft = auction.endsAt - nowSec;

  function setDiscount(value: number) {
    setDiscountInput(String(Math.max(MIN_DISCOUNT_BPS, Math.round(value))));
  }

  return (
    <GlassCard>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="heading-display font-mono text-lg font-extrabold text-white">
            #{auction.tokenId}
            {invoice ? <span className="text-[#cbe9fd]"> · {invoice.invoiceNumber}</span> : null}
          </p>
          <p className="mt-0.5 text-xs text-slate-300">
            {invoice
              ? `${actorLabel(state, invoice.supplier)} → ${actorLabel(state, invoice.buyer)}`
              : ''}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {bestBid && (
            <span className="rounded-full border border-[#836ef9]/55 bg-[#836ef9]/20 px-2.5 py-1 font-mono text-[11px] font-bold tabular-nums text-white shadow-[0_0_16px_rgba(131,110,249,0.45)]">
              ~{bestBid.finalityMs} ms · On-chain
            </span>
          )}
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-bold ${
              auction.status === 'Open'
                ? 'border-[#3781fc]/55 bg-[#1951fc]/25 text-[#cbe9fd]'
                : 'border-emerald-400/45 bg-emerald-500/15 text-emerald-200'
            }`}
          >
            <Timer className="h-3.5 w-3.5" />
            {auction.status === 'Open' ? `${formatCountdown(secondsLeft)}` : 'Finalized'}
          </span>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2.5 text-center sm:grid-cols-4">
        <div className="rounded-xl border border-white/10 bg-black/35 px-2.5 py-2.5">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Tutar
          </p>
          <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-white">
            {formatUsdc(auction.faceValueUsdc)}
          </p>
        </div>
        <div className="glass-card-cobalt rounded-xl px-2.5 py-2.5">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-[#cbe9fd]">
            En İyi İskonto
          </p>
          <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-white">
            {bestBid ? `${bestBid.discountBps} bps` : '—'}
          </p>
        </div>
        <div className="rounded-xl border border-white/10 bg-black/35 px-2.5 py-2.5">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Net Ödeme
          </p>
          <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-emerald-300">
            {bestBid ? formatUsdc(bestBid.netPayoutUsdc) : formatUsdc(auction.faceValueUsdc)}
          </p>
        </div>
        <div className="rounded-xl border border-white/10 bg-black/35 px-2.5 py-2.5">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">APR</p>
          <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-white">
            {bestBid && invoice
              ? `%${(impliedAprPercent(auction, invoice, bestBid.discountBps) ?? 0).toFixed(1)}`
              : '—'}
          </p>
        </div>
      </div>

      {/* Bid ladder */}
      <div className="mt-4">
        {auction.bids.length === 0 ? (
          <p className="rounded-xl border border-dashed border-white/15 bg-black/25 p-3 text-center text-xs text-slate-400">
            Henüz teklif yok.
          </p>
        ) : (
          <ul className="space-y-1.5">
            {[...auction.bids].reverse().map((bid) => {
              const refundedByLaterBid = auction.bids.some(
                (later) =>
                  later.refundedPreviousBidder === bid.bidder && later.timestamp >= bid.timestamp,
              );
              const isBest = bestBid?.id === bid.id;
              return (
                <li
                  key={bid.id}
                  className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs ${
                    isBest
                      ? 'border-[#3781fc]/55 bg-[#1951fc]/18'
                      : 'border-white/10 bg-black/30'
                  }`}
                >
                  <span className="min-w-0">
                    <span className="font-bold text-white">{bid.bidderLabel}</span>
                    <span className="ml-2 font-mono tabular-nums text-[#cbe9fd]">
                      {bid.discountBps} bps · {formatUsdc(bid.netPayoutUsdc)}
                    </span>
                  </span>
                  <span className="flex items-center gap-1.5">
                    {refundedByLaterBid && (
                      <span className="rounded-full border border-emerald-400/45 bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-200">
                        ↩ +{formatUsdc(bid.netPayoutUsdc)} İade
                      </span>
                    )}
                    {isBest && auction.status === 'Open' && (
                      <span className="cobalt-pill rounded-full px-2 py-0.5 text-[10px] font-bold">
                        Lider
                      </span>
                    )}
                    <span className="font-mono tabular-nums text-slate-300">
                      ~{bid.finalityMs}ms
                    </span>
                  </span>
                </li>
              );
            })}
          </ul>
        )}
        {bestBid?.refundedPreviousBidder && (
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-400/35 bg-emerald-500/12 px-3 py-2 text-[11px] font-semibold text-emerald-100">
            <span>
              {actorLabel(state, bestBid.refundedPreviousBidder)} ↩ anında iade edildi
            </span>
            {typeof bestBid.refundedAmountUsdc === 'number' && (
              <span className="font-mono text-emerald-300">
                +{formatUsdc(bestBid.refundedAmountUsdc)} USDC
              </span>
            )}
          </div>
        )}
      </div>

      {/* Bidding form */}
      {auction.status === 'Open' && (
        <div className="mt-4 border-t border-white/10 pt-4">
          <div className="flex flex-wrap items-end gap-2">
            <label className="block">
              <span className="mb-1 block text-[11px] font-semibold text-slate-400">
                İskonto (bps)
              </span>
              <input
                type="number"
                min={MIN_DISCOUNT_BPS}
                step="1"
                value={discountInput}
                onChange={(e) => setDiscountInput(e.target.value)}
                className="w-28 rounded-xl border border-[#cbe9fd]/15 bg-[#060a18]/85 px-3 py-2 font-mono text-sm tabular-nums text-white outline-none focus:border-[#3781fc]"
              />
            </label>
            <div className="flex gap-1.5">
              <Button
                variant="secondary"
                size="sm"
                disabled={busy || !bestBid}
                onClick={() => bestBid && setDiscount(bestBid.discountBps - 25)}
                className="font-mono"
              >
                −25
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={busy || !bestBid}
                onClick={() => bestBid && setDiscount(bestBid.discountBps - 50)}
                className="font-mono"
              >
                −50
              </Button>
            </div>
            <div className="ml-auto text-right font-mono text-xs tabular-nums text-slate-200">
              <span className="font-bold text-white">{formatUsdc(netPayout)}</span>
              {apr !== null && <span className="ml-2 text-[#cbe9fd]">· %{apr.toFixed(1)}</span>}
            </div>
          </div>
          <Button
            variant="primary"
            size="lg"
            disabled={busy || !validDiscount || secondsLeft <= 0}
            onClick={() => void onPlaceBid(auction.id, discountBps)}
            leftIcon={<TrendingDown className="h-4 w-4" />}
            className="mt-3 w-full"
          >
            Teklif Ver (placeBid)
          </Button>
          {bestBid && discountBps >= bestBid.discountBps ? (
            <p className="mt-2 text-[11px] font-medium text-amber-300">
              Mevcut en iyi {bestBid.discountBps} bps&apos;den düşük olmalı.
            </p>
          ) : null}
        </div>
      )}
    </GlassCard>
  );
}

export interface FinancierPanelProps {
  state: TrustInvoiceState;
  nowSec: number;
  activeActorAddress: string;
  busy: boolean;
  isLiveMode?: boolean;
  onPlaceBid: (auctionId: string, discountBps: number) => Promise<void>;
  onReportDefault: (invoiceId: string) => Promise<void>;
  onFastForwardDefault: (invoiceId: string) => Promise<void>;
}

export function FinancierPanel({
  state,
  nowSec,
  activeActorAddress,
  busy,
  isLiveMode = false,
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
    <section className="space-y-4">
      {/* Buyer mini reputation */}
      <GlassCard variant="cobalt">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="cobalt-pill flex h-9 w-9 items-center justify-center rounded-xl">
              <Landmark className="h-4 w-4 text-white" />
            </span>
            <h2 className="heading-display text-lg font-extrabold text-white sm:text-xl">
              {buyer.name}
            </h2>
          </div>
          <select
            value={financierAddress}
            onChange={(e) => setFinancierAddress(e.target.value)}
            className="rounded-xl border border-[#cbe9fd]/20 bg-[#060a18]/85 px-3 py-2 text-xs text-white outline-none focus:border-[#3781fc]"
          >
            {financiers.map((f) => (
              <option key={f.id} value={f.address}>
                {f.label} · {formatUsdc(f.usdcBalance)}
              </option>
            ))}
          </select>
        </div>

        {buyer.blacklisted ? (
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-red-400/50 bg-red-950/60 px-3.5 py-2.5">
            <Ban className="h-4 w-4 text-red-300" />
            <p className="text-xs font-bold text-red-200">KARA LİSTE · Limit: $0</p>
          </div>
        ) : null}

        <div className="mt-4 grid grid-cols-2 gap-2.5 text-center md:grid-cols-5">
          <div className="rounded-xl border border-white/12 bg-black/35 px-3 py-2">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              TWAB (MVP)
            </p>
            <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-white">
              {formatUsdc(buyer.snapshotTwabUsdc)}
            </p>
          </div>
          <div className="rounded-xl border border-white/12 bg-black/35 px-3 py-2">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Tier
            </p>
            <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-[#cbe9fd]">
              {tier.label}
            </p>
          </div>
          <div className="rounded-xl border border-white/12 bg-black/35 px-3 py-2">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Limit
            </p>
            <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-white">
              {formatUsdc(tier.limitUsdc)}
            </p>
          </div>
          <div className="rounded-xl border border-white/12 bg-black/35 px-3 py-2">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Kalan
            </p>
            <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-emerald-300">
              {formatUsdc(remainingUsdc)}
            </p>
          </div>
          <div className="col-span-2 rounded-xl border border-white/12 bg-black/35 px-3 py-2 md:col-span-1">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Geçmiş
            </p>
            <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-white">
              {buyer.settledCount} / {buyer.uniqueSuppliers}
            </p>
          </div>
        </div>
      </GlassCard>

      {/* Live auctions */}
      <div>
        <div className="mb-3 flex items-center gap-2.5">
          <Gavel className="h-5 w-5 text-[#3781fc]" />
          <h2 className="heading-display text-xl font-extrabold text-white">
            Canlı Açık Artırmalar
          </h2>
          <span className="rounded-full border border-[#3781fc]/45 bg-[#1951fc]/20 px-2.5 py-0.5 font-mono text-xs font-bold text-[#cbe9fd]">
            {openAuctions.length}
          </span>
        </div>
        {openAuctions.length === 0 ? (
          <GlassCard className="p-6 text-center text-sm text-slate-400">
            Aktif açık artırma yok.
          </GlassCard>
        ) : (
          <div className="grid gap-4 xl:grid-cols-2">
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
      <GlassCard>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="heading-display text-xl font-extrabold text-white">
            Portföy &amp; Temerrüt
          </h2>
          <span className="rounded-full border border-white/15 bg-black/35 px-3 py-1 font-mono text-[11px] text-[#cbe9fd]">
            gracePeriod: 30s (Mainnet: 7 gün)
          </span>
        </div>

        {ownedFinanced.length === 0 ? (
          <p className="mt-4 rounded-xl border border-dashed border-white/15 bg-black/25 p-5 text-center text-sm text-slate-400">
            Bu finansöre ait Financed fatura yok.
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
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#cbe9fd]/15 bg-black/35 p-4"
                >
                  <div className="min-w-0">
                    <p className="font-mono text-sm font-bold text-white">
                      #{invoice.tokenId} · {invoice.invoiceNumber} ·{' '}
                      <span className="text-[#cbe9fd]">{formatUsdc(invoice.amountUsdc)}</span>
                    </p>
                    <p className="mt-0.5 text-xs tabular-nums text-slate-300">
                      {actorLabel(state, invoice.buyer)} · {formatDateTime(invoice.dueDate)}
                      {secondsToDue > 0
                        ? ` (${formatCountdown(secondsToDue)})`
                        : ' (temerrüde hazır)'}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {!isLiveMode && (
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={busy}
                        onClick={() => void onFastForwardDefault(invoice.id)}
                        leftIcon={<FastForward className="h-3.5 w-3.5 text-amber-300" />}
                        className="border-amber-400/45 bg-amber-400/12 text-amber-100 hover:bg-amber-400/22"
                      >
                        +30s İleri Sar
                      </Button>
                    )}
                    <Button
                      variant="danger"
                      size="sm"
                      disabled={busy || !canReport}
                      onClick={() => void onReportDefault(invoice.id)}
                      leftIcon={<ShieldAlert className="h-3.5 w-3.5" />}
                    >
                      Temerrüt Bildir
                    </Button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </GlassCard>
    </section>
  );
}
