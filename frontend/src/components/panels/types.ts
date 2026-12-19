import type { Hash } from 'viem';

export type RoleTab = 'supplier' | 'buyer' | 'financier';

export type InvoiceStatus =
  | 'Pending'
  | 'Verified'
  | 'InAuction'
  | 'Financed'
  | 'Settled'
  | 'Defaulted';

export interface InvoiceRecord {
  id: string;
  tokenId: number;
  supplier: string;
  buyer: string;
  invoiceNumber: string;
  amountUsdc: number;
  dueDate: number;
  canonicalHash: Hash;
  status: InvoiceStatus;
  nftOwner: string;
  createdAt: number;
  auctionId?: string;
  gracePeriodSec: number;
}

export interface BuyerProfile {
  address: string;
  name: string;
  snapshotTwabUsdc: number;
  settledCount: number;
  uniqueSuppliers: number;
  uniqueSupplierAddresses: string[];
  blacklisted: boolean;
  creditUsedUsdc: number;
}

export interface BidEntry {
  id: string;
  bidder: string;
  bidderLabel: string;
  discountBps: number;
  netPayoutUsdc: number;
  timestamp: number;
  finalityMs: number;
  txHash: string;
  refundedPreviousBidder?: string;
  refundedAmountUsdc?: number;
}

export interface AuctionRecord {
  id: string;
  invoiceId: string;
  tokenId: number;
  faceValueUsdc: number;
  minDiscountBps: number;
  startedAt: number;
  endsAt: number;
  status: 'Open' | 'Finalized';
  bids: BidEntry[];
  winningBid?: BidEntry;
}

export interface TxTelemetry {
  id: string;
  action: string;
  status: 'Finalized' | 'Reverted';
  finalityMs: number;
  txHash: string;
  explorerUrl?: string;
  summary: string;
  timestamp: number;
  detail?: string;
}

export interface ActorWallet {
  id: string;
  role: RoleTab;
  label: string;
  address: string;
  usdcBalance: number;
}

export interface CreditTierInfo {
  /** 0 = blacklisted, otherwise 1..3 */
  tier: 0 | 1 | 2 | 3;
  ratePercent: number;
  limitUsdc: number;
  label: string;
}

export interface TrustInvoiceState {
  actors: ActorWallet[];
  buyer: BuyerProfile;
  invoices: InvoiceRecord[];
  auctions: AuctionRecord[];
  telemetry: TxTelemetry[];
  nextTokenId: number;
  nextAuctionId: number;
  nextBidId: number;
  txCounter: number;
}

export interface ActionResult {
  ok: boolean;
  error?: string;
  tx: TxTelemetry;
  state: TrustInvoiceState;
}
