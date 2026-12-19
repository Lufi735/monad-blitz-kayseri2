// Orkun: swap action calls to @/hooks & @/lib/fingerprint once ready.
// Self-contained simulation adapter for the Monad Blitz demo. Actions below
// mirror the on-chain protocol semantics (canonical fingerprint, tiered
// credit limit, reverse auction with instant refund, atomic settlement,
// grace-period default + blacklist) and are meant to be replaced 1:1 by
// Orkun's real hooks once contracts are deployed.

import {
  encodeAbiParameters,
  getAddress,
  keccak256,
  parseAbiParameters,
  parseUnits,
  stringToBytes,
  toHex,
  type Address,
  type Hash,
} from 'viem';
import { MONAD_DEPLOYMENT } from './deploymentInfo';
import type {
  ActionResult,
  ActorWallet,
  AuctionRecord,
  BidEntry,
  BuyerProfile,
  CreditTierInfo,
  InvoiceRecord,
  TrustInvoiceState,
  TxTelemetry,
} from './types';

export const EXPLORER_TX_BASE = `${MONAD_DEPLOYMENT.explorerUrl}/tx`;
export const DEMO_GRACE_PERIOD_SEC = MONAD_DEPLOYMENT.gracePeriodSeconds;
export const MAINNET_GRACE_PERIOD_SEC = 7 * 24 * 60 * 60;
export const MIN_DISCOUNT_BPS = 10;

const SUPPLIER1 = '0x5555555555555555555555555555555555555555' as const;
const SUPPLIER2 = '0x6666666666666666666666666666666666666666' as const;
const BUYER = '0x2222222222222222222222222222222222222222' as const;
const FINANCIER1 = '0x3333333333333333333333333333333333333333' as const;
const FINANCIER2 = '0x4444444444444444444444444444444444444444' as const;

export function normalizeInvoiceNumber(value: string): string {
  return value.trim().toUpperCase();
}

export interface CanonicalFingerprintInput {
  supplier: string;
  buyer: string;
  invoiceNumber: string;
  amountUsdc: number;
  dueDateUnix: number;
}

/**
 * Canonical invoice fingerprint (bit-for-bit parity with InvoiceNFT.sol):
 * keccak256(abi.encode(supplier, buyer, keccak256(bytes(normalizedInvoiceNumber)), faceValue, dueDate))
 */
export function computeCanonicalFingerprint(input: CanonicalFingerprintInput): Hash {
  const amountWei = parseUnits(input.amountUsdc.toString(), 6);
  const invoiceNumberHash = keccak256(stringToBytes(normalizeInvoiceNumber(input.invoiceNumber)));
  const encoded = encodeAbiParameters(
    parseAbiParameters('address, address, bytes32, uint128, uint64'),
    [
      getAddress(input.supplier as Address),
      getAddress(input.buyer as Address),
      invoiceNumberHash,
      amountWei,
      BigInt(Math.floor(input.dueDateUnix)),
    ],
  );
  return keccak256(encoded);
}

/**
 * Matches ReputationRegistry.sol getTier / getTierBps thresholds exactly:
 * - Tier 0 (0%): blacklisted or zero snapshot TWAB
 * - Tier 1 (2%): verified DAO baseline
 * - Tier 2 (8%): settledCount >= 1 && uniqueSuppliers >= 1
 * - Tier 3 (20%): settledCount >= 3 && uniqueSuppliers >= 2
 */
export function getCreditTierInfo(
  profile: Pick<
    BuyerProfile,
    'blacklisted' | 'settledCount' | 'uniqueSuppliers' | 'snapshotTwabUsdc'
  >,
): CreditTierInfo {
  if (profile.blacklisted || profile.snapshotTwabUsdc <= 0) {
    return { tier: 0, ratePercent: 0, limitUsdc: 0, label: 'Kara Liste' };
  }
  if (profile.settledCount >= 3 && profile.uniqueSuppliers >= 2) {
    return {
      tier: 3,
      ratePercent: 20,
      limitUsdc: profile.snapshotTwabUsdc * 0.2,
      label: 'Tier 3: %20',
    };
  }
  if (profile.settledCount >= 1 && profile.uniqueSuppliers >= 1) {
    return {
      tier: 2,
      ratePercent: 8,
      limitUsdc: profile.snapshotTwabUsdc * 0.08,
      label: 'Tier 2: %8',
    };
  }
  return {
    tier: 1,
    ratePercent: 2,
    limitUsdc: profile.snapshotTwabUsdc * 0.02,
    label: 'Tier 1: %2',
  };
}

// ---------------------------------------------------------------------------
// Display helpers (shared by panels)
// ---------------------------------------------------------------------------

const usdcFormatter = new Intl.NumberFormat('tr-TR', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

export function formatUsdc(value: number): string {
  return `${usdcFormatter.format(value)} USDC`;
}

export function shortHash(hash: string): string {
  if (hash.length <= 14) return hash;
  return `${hash.slice(0, 8)}…${hash.slice(-6)}`;
}

export function formatCountdown(totalSec: number): string {
  if (totalSec <= 0) return 'süresi doldu';
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = Math.floor(totalSec % 60);
  if (days > 0) return `${days}g ${hours}sa ${minutes}dk`;
  if (hours > 0) return `${hours}sa ${String(minutes).padStart(2, '0')}dk ${String(seconds).padStart(2, '0')}sn`;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

const dateTimeFormatter = new Intl.DateTimeFormat('tr-TR', {
  day: '2-digit',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
});

export function formatDateTime(unixSec: number): string {
  return dateTimeFormatter.format(new Date(unixSec * 1000));
}

export function findActor(state: TrustInvoiceState, address: string): ActorWallet | undefined {
  return state.actors.find((a) => a.address.toLowerCase() === address.toLowerCase());
}

export function actorLabel(state: TrustInvoiceState, address: string): string {
  return findActor(state, address)?.label ?? shortHash(address);
}

// ---------------------------------------------------------------------------
// Internal simulation plumbing
// ---------------------------------------------------------------------------

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

async function simulateFinality(): Promise<number> {
  const startedAt = performance.now();
  const targetMs = 340 + Math.floor(Math.random() * 240); // 340–580 ms, Monad-like
  await sleep(targetMs);
  return Math.max(1, Math.round(performance.now() - startedAt));
}

function mockTxHash(seed: string): string {
  return keccak256(toHex(seed));
}

function makeTelemetry(
  state: TrustInvoiceState,
  action: string,
  status: TxTelemetry['status'],
  finalityMs: number,
  summary: string,
  detail?: string,
): TxTelemetry {
  state.txCounter += 1;
  const hash = mockTxHash(`${state.txCounter}:${action}:${summary}:${Date.now()}`);
  const tx: TxTelemetry = {
    id: `tx-${state.txCounter}`,
    action,
    status,
    finalityMs,
    txHash: hash,
    summary,
    timestamp: Math.floor(Date.now() / 1000),
    explorerUrl: `${EXPLORER_TX_BASE}/${hash}`,
    ...(detail ? { detail } : {}),
  };
  state.telemetry = [tx, ...state.telemetry].slice(0, 30);
  return tx;
}

function cloneState(state: TrustInvoiceState): TrustInvoiceState {
  return structuredClone(state);
}

function syncBuyerCounts(state: TrustInvoiceState): void {
  state.buyer.uniqueSuppliers = state.buyer.uniqueSupplierAddresses.length;
}

function creditRejection(
  state: TrustInvoiceState,
  amountUsdc: number,
): { code: string; summary: string } | null {
  const tier = getCreditTierInfo(state.buyer);
  if (state.buyer.blacklisted) {
    return {
      code: 'BuyerBlacklisted',
      summary: 'Alıcı DAO kara listede — kredi limiti $0.',
    };
  }
  if (state.buyer.creditUsedUsdc + amountUsdc > tier.limitUsdc) {
    return {
      code: 'CreditLimitExceeded',
      summary: `Kredi limiti aşıldı: kullanılan ${formatUsdc(state.buyer.creditUsedUsdc)} + ${formatUsdc(amountUsdc)} > limit ${formatUsdc(tier.limitUsdc)} (${tier.label}).`,
    };
  }
  return null;
}

function findInvoice(state: TrustInvoiceState, invoiceId: string): InvoiceRecord | undefined {
  return state.invoices.find((i) => i.id === invoiceId);
}

function findAuction(state: TrustInvoiceState, auctionId: string): AuctionRecord | undefined {
  return state.auctions.find((a) => a.id === auctionId);
}

function bestBid(auction: AuctionRecord): BidEntry | undefined {
  if (auction.bids.length === 0) return undefined;
  return auction.bids.reduce((best, bid) =>
    bid.discountBps < best.discountBps ? bid : best,
  );
}

function addActorBalance(state: TrustInvoiceState, address: string, deltaUsdc: number): void {
  const actor = findActor(state, address);
  if (actor) {
    actor.usdcBalance = Math.round((actor.usdcBalance + deltaUsdc) * 100) / 100;
  }
}

// ---------------------------------------------------------------------------
// Seed state (Faz 2 demo data)
// ---------------------------------------------------------------------------

export function createInitialState(nowSec: number = Math.floor(Date.now() / 1000)): TrustInvoiceState {
  const DAY = 86400;

  const invoice1Due = nowSec + 60;
  const invoice2Due = nowSec + 14 * DAY;
  const invoice3Due = nowSec + 21 * DAY;

  const hash1 = computeCanonicalFingerprint({
    supplier: SUPPLIER1,
    buyer: BUYER,
    invoiceNumber: 'INV-2026-0001',
    amountUsdc: 1850,
    dueDateUnix: invoice1Due,
  });
  const hash2 = computeCanonicalFingerprint({
    supplier: SUPPLIER2,
    buyer: BUYER,
    invoiceNumber: 'INV-2026-0002',
    amountUsdc: 2400,
    dueDateUnix: invoice2Due,
  });
  const hash3 = computeCanonicalFingerprint({
    supplier: SUPPLIER1,
    buyer: BUYER,
    invoiceNumber: 'INV-2026-0003',
    amountUsdc: 2900,
    dueDateUnix: invoice3Due,
  });

  const winningBid1: BidEntry = {
    id: 'bid-1',
    bidder: FINANCIER1,
    bidderLabel: 'Finansör 1 · Anadolu Capital',
    discountBps: 450,
    netPayoutUsdc: 1766.75,
    timestamp: nowSec - 6900,
    finalityMs: 412,
    txHash: mockTxHash('seed-bid-1'),
  };

  const seedBid3: BidEntry = {
    id: 'bid-2',
    bidder: FINANCIER1,
    bidderLabel: 'Finansör 1 · Anadolu Capital',
    discountBps: 400,
    netPayoutUsdc: 2784,
    timestamp: nowSec - 45,
    finalityMs: 438,
    txHash: mockTxHash('seed-bid-3'),
  };

  const state: TrustInvoiceState = {
    actors: [
      { id: 'supplier-1', role: 'supplier', label: 'Tedarikçi 1 · Erciyes Lojistik', address: SUPPLIER1, usdcBalance: 10250 },
      { id: 'supplier-2', role: 'supplier', label: 'Tedarikçi 2 · Kapadokya Yazılım', address: SUPPLIER2, usdcBalance: 3200 },
      { id: 'buyer-1', role: 'buyer', label: 'Alıcı DAO · AlphaDAO Treasury', address: BUYER, usdcBalance: 250000 },
      // Finansör 1: 500,000 başlangıç − 1,850 (#1 fonlama) − 2,784 (#3 escrow) = 495,366
      { id: 'financier-1', role: 'financier', label: 'Finansör 1 · Anadolu Capital', address: FINANCIER1, usdcBalance: 495366 },
      { id: 'financier-2', role: 'financier', label: 'Finansör 2 · Monad Liquidity', address: FINANCIER2, usdcBalance: 475000 },
    ],
    buyer: {
      address: BUYER,
      name: 'AlphaDAO Treasury',
      snapshotTwabUsdc: 250000,
      settledCount: 2,
      uniqueSuppliers: 1,
      uniqueSupplierAddresses: [SUPPLIER1],
      blacklisted: false,
      creditUsedUsdc: 1850,
    },
    invoices: [
      {
        id: 'inv-1',
        tokenId: 1,
        supplier: SUPPLIER1,
        buyer: BUYER,
        invoiceNumber: 'INV-2026-0001',
        amountUsdc: 1850,
        dueDate: invoice1Due,
        canonicalHash: hash1,
        status: 'Financed',
        nftOwner: FINANCIER1,
        createdAt: nowSec - 7200,
        auctionId: 'auc-1',
        gracePeriodSec: DEMO_GRACE_PERIOD_SEC,
      },
      {
        id: 'inv-2',
        tokenId: 2,
        supplier: SUPPLIER2,
        buyer: BUYER,
        invoiceNumber: 'INV-2026-0002',
        amountUsdc: 2400,
        dueDate: invoice2Due,
        canonicalHash: hash2,
        status: 'Verified',
        nftOwner: SUPPLIER2,
        createdAt: nowSec - 3600,
        gracePeriodSec: DEMO_GRACE_PERIOD_SEC,
      },
      {
        id: 'inv-3',
        tokenId: 3,
        supplier: SUPPLIER1,
        buyer: BUYER,
        invoiceNumber: 'INV-2026-0003',
        amountUsdc: 2900,
        dueDate: invoice3Due,
        canonicalHash: hash3,
        status: 'InAuction',
        nftOwner: SUPPLIER1,
        createdAt: nowSec - 7200,
        auctionId: 'auc-2',
        gracePeriodSec: DEMO_GRACE_PERIOD_SEC,
      },
    ],
    auctions: [
      {
        id: 'auc-1',
        invoiceId: 'inv-1',
        tokenId: 1,
        faceValueUsdc: 1850,
        minDiscountBps: MIN_DISCOUNT_BPS,
        startedAt: nowSec - 7200,
        endsAt: nowSec - 6900,
        status: 'Finalized',
        bids: [winningBid1],
        winningBid: winningBid1,
      },
      {
        id: 'auc-2',
        invoiceId: 'inv-3',
        tokenId: 3,
        faceValueUsdc: 2900,
        minDiscountBps: MIN_DISCOUNT_BPS,
        startedAt: nowSec - 60,
        endsAt: nowSec + 600,
        status: 'Open',
        bids: [seedBid3],
      },
    ],
    telemetry: [],
    nextTokenId: 4,
    nextAuctionId: 3,
    nextBidId: 3,
    txCounter: 0,
  };

  syncBuyerCounts(state);
  return state;
}

// ---------------------------------------------------------------------------
// Actions (async, measured simulated Monad finality)
// ---------------------------------------------------------------------------

export interface MintInvoiceInput {
  supplier: string;
  buyer: string;
  invoiceNumber: string;
  amountUsdc: number;
  dueDateUnix: number;
}

export async function mintInvoice(
  prevState: TrustInvoiceState,
  input: MintInvoiceInput,
): Promise<ActionResult> {
  const finalityMs = await simulateFinality();
  const state = cloneState(prevState);
  const nowSec = Math.floor(Date.now() / 1000);
  const normalizedNumber = normalizeInvoiceNumber(input.invoiceNumber);

  if (!normalizedNumber || input.amountUsdc <= 0 || !Number.isFinite(input.amountUsdc)) {
    const tx = makeTelemetry(state, 'mintInvoice', 'Reverted', finalityMs, 'Geçersiz fatura girdisi (numara/Tutar).', 'InvalidInvoiceInput');
    return { ok: false, error: 'Geçersiz fatura girdisi.', tx, state };
  }
  if (input.dueDateUnix <= nowSec) {
    const tx = makeTelemetry(state, 'mintInvoice', 'Reverted', finalityMs, 'Vade geçmiş bir tarih olamaz.', 'InvalidDueDate');
    return { ok: false, error: 'Vade geçmiş bir tarih olamaz.', tx, state };
  }

  const hash = computeCanonicalFingerprint(input);
  const duplicate = state.invoices.find((i) => i.canonicalHash.toLowerCase() === hash.toLowerCase());
  if (duplicate) {
    const tx = makeTelemetry(
      state,
      'mintInvoice',
      'Reverted',
      finalityMs,
      `MÜKERER FATURA REDDEDİLDİ (DuplicateInvoiceFingerprint) · #${duplicate.tokenId} ile çakışıyor.`,
      hash,
    );
    return { ok: false, error: 'DuplicateInvoiceFingerprint', tx, state };
  }

  const tokenId = state.nextTokenId;
  state.nextTokenId += 1;
  const invoice: InvoiceRecord = {
    id: `inv-${tokenId}`,
    tokenId,
    supplier: input.supplier,
    buyer: input.buyer,
    invoiceNumber: normalizedNumber,
    amountUsdc: Math.round(input.amountUsdc * 100) / 100,
    dueDate: Math.floor(input.dueDateUnix),
    canonicalHash: hash,
    status: 'Pending',
    nftOwner: input.supplier,
    createdAt: nowSec,
    gracePeriodSec: DEMO_GRACE_PERIOD_SEC,
  };
  state.invoices = [invoice, ...state.invoices];

  const tx = makeTelemetry(
    state,
    'mintInvoice',
    'Finalized',
    finalityMs,
    `Fatura basıldı · InvoiceNFT #${tokenId} · ${normalizedNumber} · kanonik hash ${shortHash(hash)}.`,
    hash,
  );
  return { ok: true, tx, state };
}

export async function verifyInvoice(
  prevState: TrustInvoiceState,
  invoiceId: string,
): Promise<ActionResult> {
  const finalityMs = await simulateFinality();
  const state = cloneState(prevState);
  const invoice = findInvoice(state, invoiceId);

  if (!invoice || invoice.status !== 'Pending') {
    const tx = makeTelemetry(state, 'verifyInvoice', 'Reverted', finalityMs, 'Fatura onay beklemiyor.', 'InvoiceNotPending');
    return { ok: false, error: 'Fatura onay beklemiyor.', tx, state };
  }
  const rejection = creditRejection(state, invoice.amountUsdc);
  if (rejection) {
    const tx = makeTelemetry(state, 'verifyInvoice', 'Reverted', finalityMs, rejection.summary, rejection.code);
    return { ok: false, error: rejection.code, tx, state };
  }

  invoice.status = 'Verified';
  const tx = makeTelemetry(
    state,
    'verifyInvoice',
    'Finalized',
    finalityMs,
    `DAO onayı verildi · Fatura #${invoice.tokenId} → Verified. Kredi limiti uygun.`,
  );
  return { ok: true, tx, state };
}

export async function startAuction(
  prevState: TrustInvoiceState,
  invoiceId: string,
): Promise<ActionResult> {
  const finalityMs = await simulateFinality();
  const state = cloneState(prevState);
  const invoice = findInvoice(state, invoiceId);
  const nowSec = Math.floor(Date.now() / 1000);

  if (!invoice || invoice.status !== 'Verified') {
    const tx = makeTelemetry(state, 'startAuction', 'Reverted', finalityMs, 'Açık artırma yalnızca Verified faturalar için açılabilir.', 'InvoiceNotVerified');
    return { ok: false, error: 'InvoiceNotVerified', tx, state };
  }
  const rejection = creditRejection(state, invoice.amountUsdc);
  if (rejection) {
    const tx = makeTelemetry(state, 'startAuction', 'Reverted', finalityMs, rejection.summary, rejection.code);
    return { ok: false, error: rejection.code, tx, state };
  }

  const auctionId = `auc-${state.nextAuctionId}`;
  state.nextAuctionId += 1;
  const auction: AuctionRecord = {
    id: auctionId,
    invoiceId: invoice.id,
    tokenId: invoice.tokenId,
    faceValueUsdc: invoice.amountUsdc,
    minDiscountBps: MIN_DISCOUNT_BPS,
    startedAt: nowSec,
    endsAt: nowSec + 300,
    status: 'Open',
    bids: [],
  };
  state.auctions = [auction, ...state.auctions];
  invoice.status = 'InAuction';
  invoice.auctionId = auctionId;

  const tx = makeTelemetry(
    state,
    'startAuction',
    'Finalized',
    finalityMs,
    `Ters açık artırma açıldı · Fatura #${invoice.tokenId} · ${formatUsdc(invoice.amountUsdc)} · 5 dk pencere.`,
  );
  return { ok: true, tx, state };
}

export interface PlaceBidInput {
  auctionId: string;
  bidder: string;
  discountBps: number;
}

export async function placeBid(
  prevState: TrustInvoiceState,
  input: PlaceBidInput,
): Promise<ActionResult> {
  const finalityMs = await simulateFinality();
  const state = cloneState(prevState);
  const auction = findAuction(state, input.auctionId);
  const nowSec = Math.floor(Date.now() / 1000);

  if (!auction || auction.status !== 'Open') {
    const tx = makeTelemetry(state, 'placeBid', 'Reverted', finalityMs, 'Açık artırma kapalı.', 'AuctionNotOpen');
    return { ok: false, error: 'AuctionNotOpen', tx, state };
  }
  if (nowSec > auction.endsAt) {
    const tx = makeTelemetry(state, 'placeBid', 'Reverted', finalityMs, 'Açık artırma süresi doldu.', 'AuctionEnded');
    return { ok: false, error: 'AuctionEnded', tx, state };
  }
  if (input.discountBps < MIN_DISCOUNT_BPS || input.discountBps >= 10000) {
    const tx = makeTelemetry(state, 'placeBid', 'Reverted', finalityMs, `İskonto en az ${MIN_DISCOUNT_BPS} bps olmalı.`, 'DiscountTooLow');
    return { ok: false, error: 'DiscountTooLow', tx, state };
  }

  const previousBest = bestBid(auction);
  if (previousBest && input.discountBps >= previousBest.discountBps) {
    const tx = makeTelemetry(
      state,
      'placeBid',
      'Reverted',
      finalityMs,
      `Teklif reddedildi: ${input.discountBps} bps, mevcut en iyi ${previousBest.discountBps} bps'den düşük değil.`,
      'BidNotLower',
    );
    return { ok: false, error: 'BidNotLower', tx, state };
  }

  const bidderActor = findActor(state, input.bidder);
  if (!bidderActor || bidderActor.role !== 'financier') {
    const tx = makeTelemetry(state, 'placeBid', 'Reverted', finalityMs, 'Teklif veren bir Finansör aktörü olmalı.', 'NotFinancier');
    return { ok: false, error: 'NotFinancier', tx, state };
  }

  const netPayoutUsdc =
    Math.round(auction.faceValueUsdc * (1 - input.discountBps / 10000) * 100) / 100;
  if (bidderActor.usdcBalance < netPayoutUsdc) {
    const tx = makeTelemetry(state, 'placeBid', 'Reverted', finalityMs, 'Finansör bakiyesi yetersiz.', 'InsufficientBalance');
    return { ok: false, error: 'InsufficientBalance', tx, state };
  }

  // Escrow from the new bidder; instantly refund the previous best bidder.
  addActorBalance(state, input.bidder, -netPayoutUsdc);
  let refundSummary = '';
  if (previousBest) {
    addActorBalance(state, previousBest.bidder, previousBest.netPayoutUsdc);
    refundSummary = ` Önceki teklif sahibi ${previousBest.bidderLabel.split('·')[0]?.trim() ?? ''} için ${formatUsdc(previousBest.netPayoutUsdc)} anında iade edildi.`.trim();
  }

  const bid: BidEntry = {
    id: `bid-${state.nextBidId}`,
    bidder: input.bidder,
    bidderLabel: bidderActor.label,
    discountBps: input.discountBps,
    netPayoutUsdc,
    timestamp: nowSec,
    finalityMs,
    txHash: mockTxHash(`bid-${state.nextBidId}:${input.auctionId}:${input.bidder}`),
    ...(previousBest
      ? {
          refundedPreviousBidder: previousBest.bidder,
          refundedAmountUsdc: previousBest.netPayoutUsdc,
        }
      : {}),
  };
  state.nextBidId += 1;
  auction.bids = [...auction.bids, bid];

  const tx = makeTelemetry(
    state,
    'placeBid',
    'Finalized',
    finalityMs,
    `Teklif verildi · ${bidderActor.label} · ${input.discountBps} bps iskonto · net ${formatUsdc(netPayoutUsdc)}.${refundSummary ? ` ${refundSummary}` : ''}`,
  );
  return { ok: true, tx, state };
}

export async function finalizeAuction(
  prevState: TrustInvoiceState,
  invoiceId: string,
): Promise<ActionResult> {
  const finalityMs = await simulateFinality();
  const state = cloneState(prevState);
  const invoice = findInvoice(state, invoiceId);
  const auction = invoice?.auctionId ? findAuction(state, invoice.auctionId) : undefined;
  const winningBid = auction ? bestBid(auction) : undefined;

  if (!invoice || invoice.status !== 'InAuction' || !auction || auction.status !== 'Open') {
    const tx = makeTelemetry(state, 'finalizeAuction', 'Reverted', finalityMs, 'Açık artırma aktif değil.', 'AuctionNotOpen');
    return { ok: false, error: 'AuctionNotOpen', tx, state };
  }
  if (!winningBid) {
    const tx = makeTelemetry(state, 'finalizeAuction', 'Reverted', finalityMs, 'Teklif gelmeden fonlama yapılamaz.', 'NoBids');
    return { ok: false, error: 'NoBids', tx, state };
  }

  // Concurrency guard: re-check the credit cap at finalization time.
  const rejection = creditRejection(state, invoice.amountUsdc);
  if (rejection) {
    const tx = makeTelemetry(
      state,
      'finalizeAuction',
      'Reverted',
      finalityMs,
      `Fonlama reddedildi (eşzamanlı limit koruması): ${rejection.summary}`,
      rejection.code,
    );
    return { ok: false, error: rejection.code, tx, state };
  }

  // Atomic: escrowed net USDC -> supplier, InvoiceNFT -> winning financier.
  addActorBalance(state, invoice.supplier, winningBid.netPayoutUsdc);
  invoice.nftOwner = winningBid.bidder;
  invoice.status = 'Financed';
  state.buyer.creditUsedUsdc += invoice.amountUsdc;

  auction.status = 'Finalized';
  auction.winningBid = winningBid;

  const tx = makeTelemetry(
    state,
    'finalizeAuction',
    'Finalized',
    finalityMs,
    `Atomik fonlama · ${formatUsdc(winningBid.netPayoutUsdc)} Tedarikçi'ye aktarıldı, NFT #${invoice.tokenId} → ${winningBid.bidderLabel}.`,
  );
  return { ok: true, tx, state };
}

export async function settleInvoice(
  prevState: TrustInvoiceState,
  invoiceId: string,
): Promise<ActionResult> {
  const finalityMs = await simulateFinality();
  const state = cloneState(prevState);
  const invoice = findInvoice(state, invoiceId);

  if (!invoice || invoice.status !== 'Financed') {
    const tx = makeTelemetry(state, 'settleInvoice', 'Reverted', finalityMs, 'Fatura ödeme (settle) durumunda değil.', 'InvoiceNotFinanced');
    return { ok: false, error: 'InvoiceNotFinanced', tx, state };
  }

  const buyerActor = findActor(state, state.buyer.address);
  if (buyerActor && buyerActor.usdcBalance < invoice.amountUsdc) {
    const tx = makeTelemetry(state, 'settleInvoice', 'Reverted', finalityMs, 'Alıcı DAO bakiyesi yetersiz.', 'InsufficientBalance');
    return { ok: false, error: 'InsufficientBalance', tx, state };
  }

  const tierBefore = getCreditTierInfo(state.buyer);
  const supplierWasUniqueBefore = state.buyer.uniqueSupplierAddresses.some(
    (a) => a.toLowerCase() === invoice.supplier.toLowerCase(),
  );

  // Face value is paid directly to the current NFT owner (the financier).
  if (buyerActor) addActorBalance(state, state.buyer.address, -invoice.amountUsdc);
  addActorBalance(state, invoice.nftOwner, invoice.amountUsdc);

  invoice.status = 'Settled';
  state.buyer.creditUsedUsdc = Math.max(0, state.buyer.creditUsedUsdc - invoice.amountUsdc);
  state.buyer.settledCount += 1;
  if (!supplierWasUniqueBefore) {
    state.buyer.uniqueSupplierAddresses = [
      ...state.buyer.uniqueSupplierAddresses,
      invoice.supplier,
    ];
    syncBuyerCounts(state);
  }

  const tierAfter = getCreditTierInfo(state.buyer);
  const tierSummary =
    tierAfter.limitUsdc > tierBefore.limitUsdc
      ? ` Kredi limiti arttı: ${tierBefore.label} (${formatUsdc(tierBefore.limitUsdc)}) → ${tierAfter.label} (${formatUsdc(tierAfter.limitUsdc)}).`
      : supplierWasUniqueBefore
        ? ' Aynı tedarikçi — uniqueSuppliers artmadı (wash factoring koruması).'
        : '';
  const tx = makeTelemetry(
    state,
    'settleInvoice',
    'Finalized',
    finalityMs,
    `Vade ödemesi tamam · ${formatUsdc(invoice.amountUsdc)} doğrudan NFT sahibi ${actorLabel(state, invoice.nftOwner)}'e aktarıldı.${tierSummary}`,
  );
  return { ok: true, tx, state };
}

export async function reportDefault(
  prevState: TrustInvoiceState,
  invoiceId: string,
): Promise<ActionResult> {
  const finalityMs = await simulateFinality();
  const state = cloneState(prevState);
  const invoice = findInvoice(state, invoiceId);
  const nowSec = Math.floor(Date.now() / 1000);

  if (!invoice || invoice.status !== 'Financed') {
    const tx = makeTelemetry(state, 'reportDefault', 'Reverted', finalityMs, 'Temerrüt yalnızca Financed faturalar için bildirilebilir.', 'InvoiceNotFinanced');
    return { ok: false, error: 'InvoiceNotFinanced', tx, state };
  }

  const defaultAtSec = invoice.dueDate + invoice.gracePeriodSec;
  if (nowSec < defaultAtSec) {
    const remaining = formatCountdown(defaultAtSec - nowSec);
    const tx = makeTelemetry(
      state,
      'reportDefault',
      'Reverted',
      finalityMs,
      `Henüz temerrüt sayılamaz: vade + gracePeriod (${invoice.gracePeriodSec}sn) dolmadı, kalan süre ${remaining}.`,
      'GracePeriodNotElapsed',
    );
    return { ok: false, error: 'GracePeriodNotElapsed', tx, state };
  }

  invoice.status = 'Defaulted';
  state.buyer.blacklisted = true;
  state.buyer.creditUsedUsdc = Math.max(0, state.buyer.creditUsedUsdc - invoice.amountUsdc);

  const tx = makeTelemetry(
    state,
    'reportDefault',
    'Finalized',
    finalityMs,
    `Temerrüt bildirildi · Fatura #${invoice.tokenId} Defaulted · Alıcı DAO kara listeye alındı, kredi limiti $0.`,
  );
  return { ok: true, tx, state };
}

/** Demo-only helper: push a financed invoice past dueDate + gracePeriod. */
export function fastForwardDefault(
  prevState: TrustInvoiceState,
  invoiceId: string,
): ActionResult {
  const state = cloneState(prevState);
  const invoice = findInvoice(state, invoiceId);
  const nowSec = Math.floor(Date.now() / 1000);

  if (!invoice || invoice.status !== 'Financed') {
    const tx = makeTelemetry(state, 'fastForwardDefault', 'Reverted', 0, 'İleri sarma yalnızca Financed faturalar için.', 'InvoiceNotFinanced');
    return { ok: false, error: 'InvoiceNotFinanced', tx, state };
  }

  invoice.dueDate = nowSec - invoice.gracePeriodSec - 10;
  const tx = makeTelemetry(
    state,
    'fastForwardDefault',
    'Finalized',
    0,
    `Demo: vade ileri sarıldı · Fatura #${invoice.tokenId} artık vade + gracePeriod sonrası.`,
  );
  return { ok: true, tx, state };
}

export function resetDemo(): ActionResult {
  const state = createInitialState();
  const tx = makeTelemetry(state, 'resetDemo', 'Finalized', 0, 'Demo durumu sıfırlandı.');
  return { ok: true, tx, state };
}
