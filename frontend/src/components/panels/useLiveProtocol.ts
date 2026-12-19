'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { createRefreshScope } from '@/lib/refreshScope';
import {
  formatUnits,
  getAddress,
  isAddress,
  parseUnits,
  zeroAddress,
  type Address,
  type Hash,
} from 'viem';
import { readContract } from 'viem/actions';
import { useAccount } from 'wagmi';
import { config, monadTestnet } from '@/lib/chains';
import type { Deployment } from '@/lib/contracts';
import { fingerprint, normalizeInvoiceNumber } from '@/lib/fingerprint';
import {
  useApprove,
  useFaucet,
  useFinalizeAuction,
  useListInvoice,
  useMintInvoice,
  usePlaceBid,
  useReportDefault,
  useSettleInvoice,
  useVerifyInvoice,
} from '@/hooks/panels';
import { formatUsdc, shortHash, type MintInvoiceInput } from './demoStore';
import type {
  ActorWallet,
  AuctionRecord,
  BidEntry,
  BuyerProfile,
  InvoiceRecord,
  InvoiceStatus,
  VerivoState,
  TxTelemetry,
} from './types';

interface OnChainInvoice {
  fingerprint: Hash;
  supplier: Address;
  dueDate: bigint;
  createdAt: number;
  buyer: Address;
  faceValue: bigint;
  status: number;
}

interface OnChainAuction {
  seller: Address;
  endTime: bigint;
  maxDiscountBps: number;
  bestDiscountBps: number;
  bestBidder: Address;
  bestBidAmount: bigint;
  active: boolean;
}

interface OnChainBuyerProfile {
  twabSnapshotUSDC: bigint;
  activeExposureUSDC: bigint;
  twabUpdatedAt: bigint;
  settledCount: number;
  uniqueSuppliers: number;
  defaultCount: number;
  isVerifiedDAO: boolean;
  isBlacklisted: boolean;
}

const STATUS_MAP: Record<number, InvoiceStatus> = {
  0: 'Pending',
  1: 'Verified',
  2: 'InAuction',
  3: 'Financed',
  4: 'Settled',
  5: 'Defaulted',
};

const DEFAULT_FALLBACK_BUYER = '0xa7dD35650A4B50c502Ec90701801b407A1B2D16d' as Address;

function formatContractError(error: unknown): { message: string; code: string } {
  const raw =
    error instanceof Error
      ? `${error.name}: ${error.message}`
      : typeof error === 'object' && error !== null
        ? JSON.stringify(error)
        : String(error);

  if (/user rejected|4001|denied transaction/i.test(raw)) {
    return { message: 'İşlem cüzdan tarafından reddedildi.', code: 'UserRejected' };
  }
  if (/DuplicateInvoiceFingerprint/i.test(raw)) {
    return {
      message: 'Mükerrer fatura reddedildi: bu kanonik keccak256 parmak izi zaten zincirde kayıtlı.',
      code: 'DuplicateInvoiceFingerprint',
    };
  }
  if (/OnlyBuyerCanVerify/i.test(raw)) {
    return { message: 'Bu faturayı yalnızca alıcı DAO cüzdanı onaylayabilir.', code: 'OnlyBuyerCanVerify' };
  }
  if (/CreditLimitExceeded/i.test(raw)) {
    return { message: 'Alıcı DAO kredi limiti aşıldı veya alıcı kara listede.', code: 'CreditLimitExceeded' };
  }
  if (/BuyerBlacklisted/i.test(raw)) {
    return { message: 'Alıcı DAO temerrüt nedeniyle kara listede (limit: $0).', code: 'BuyerBlacklisted' };
  }
  if (/BuyerNotRegistered/i.test(raw)) {
    return { message: 'Alıcı adresi ReputationRegistry üzerinde kayıtlı DAO değil.', code: 'BuyerNotRegistered' };
  }
  if (/BidTooHigh/i.test(raw)) {
    return { message: 'Teklif iskonto oranı mevcut en iyi tekliften düşük olmalı.', code: 'BidTooHigh' };
  }
  if (/UnauthorizedBidder/i.test(raw)) {
    return { message: 'Tedarikçi ve alıcı kendi faturasına teklif veremez.', code: 'UnauthorizedBidder' };
  }
  if (/GracePeriodNotElapsed/i.test(raw)) {
    return { message: 'Vade + gracePeriod süresi henüz dolmadı.', code: 'GracePeriodNotElapsed' };
  }
  if (/NotInvoiceOwner/i.test(raw)) {
    return { message: 'Bu işlem yalnızca InvoiceNFT sahibi tarafından yapılabilir.', code: 'NotInvoiceOwner' };
  }
  if (/NotBuyer/i.test(raw)) {
    return { message: 'Vade ödemesini yalnızca alıcı DAO cüzdanı yapabilir.', code: 'NotBuyer' };
  }
  if (/SelfInvoicingNotAllowed/i.test(raw)) {
    return { message: 'Tedarikçi kendine fatura kesemez.', code: 'SelfInvoicingNotAllowed' };
  }
  if (/InvalidDueDate/i.test(raw)) {
    return { message: 'Vade tarihi şu andan ileri bir zaman olmalı.', code: 'InvalidDueDate' };
  }
  if (/AuctionStillActive/i.test(raw)) {
    return { message: 'Açık artırmayı erken yalnızca satıcı sonlandırabilir.', code: 'AuctionStillActive' };
  }
  if (/Cüzdanı Monad Testnet/i.test(raw)) {
    return { message: 'Cüzdanı Monad Testnet (10143) ağına bağlayın.', code: 'WrongChain' };
  }
  if (/Request exceeds defined limit|-32005|\b429\b|Rate limit|Too many requests/i.test(raw)) {
    return {
      message:
        'Cüzdanın Monad Testnet RPC’si rate limit (429) veriyor. Telefon internetine (hotspot) geçin veya cüzdanda RPC’yi https://rpc.ankr.com/monad_testnet yapın.',
      code: 'RpcRateLimit',
    };
  }
  const shortMsg =
    error instanceof Error ? error.message.split('\n')[0].slice(0, 140) : 'İşlem başarısız oldu.';
  return { message: shortMsg, code: 'TxFailed' };
}

function toUsdcNumber(amount: bigint): number {
  return Number(formatUnits(amount, 6));
}

export interface UseLiveProtocolResult {
  liveState: VerivoState;
  connectedAddress?: Address;
  isConnected: boolean;
  isCorrectChain: boolean;
  walletUsdcBalance: number;
  buyerAddressInput: string;
  setBuyerAddressInput: (value: string) => void;
  gracePeriodSec: number;
  isLoading: boolean;
  isRefreshing: boolean;
  lastError: string | null;
  busyAction: string | null;
  refresh: () => Promise<void>;
  mintInvoice: (input: MintInvoiceInput) => Promise<void>;
  verifyInvoice: (invoiceId: string) => Promise<void>;
  startAuction: (invoiceId: string, maxDiscountBps?: number, durationSec?: number) => Promise<void>;
  placeBid: (auctionId: string, discountBps: number) => Promise<void>;
  finalizeAuction: (invoiceId: string) => Promise<void>;
  settleInvoice: (invoiceId: string) => Promise<void>;
  reportDefault: (invoiceId: string) => Promise<void>;
  claimFaucet: (amountUsdc?: number) => Promise<void>;
  dismissTelemetry: (id: string) => void;
}

export function useLiveProtocol(contracts: Deployment, enabled: boolean): UseLiveProtocolResult {
  const { address, isConnected, chainId } = useAccount();
  const isCorrectChain = chainId === monadTestnet.id;

  const [buyerAddressInput, setBuyerAddressInput] = useState<string>(DEFAULT_FALLBACK_BUYER);
  const [gracePeriodSec, setGracePeriodSec] = useState<number>(30);
  const [walletUsdcBalance, setWalletUsdcBalance] = useState<number>(0);
  const [walletAllowance, setWalletAllowance] = useState<bigint>(0n);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [lastError, setLastError] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [invoices, setInvoices] = useState<InvoiceRecord[]>([]);
  const [auctions, setAuctions] = useState<AuctionRecord[]>([]);
  const [telemetry, setTelemetry] = useState<TxTelemetry[]>([]);
  const emptyBuyer = useMemo<BuyerProfile>(() => ({
    address: DEFAULT_FALLBACK_BUYER,
    name: 'Canlı Alıcı DAO',
    snapshotTwabUsdc: 0,
    settledCount: 0,
    uniqueSuppliers: 0,
    uniqueSupplierAddresses: [],
    blacklisted: false,
    creditUsedUsdc: 0,
  }), []);
  const [buyerProfile, setBuyerProfile] = useState<BuyerProfile>(emptyBuyer);

  const mintMut = useMintInvoice(contracts);
  const verifyMut = useVerifyInvoice(contracts);
  const listMut = useListInvoice(contracts);
  const bidMut = usePlaceBid(contracts);
  const finalizeMut = useFinalizeAuction(contracts);
  const settleMut = useSettleInvoice(contracts);
  const defaultMut = useReportDefault(contracts);
  const approveMut = useApprove(contracts);
  const faucetMut = useFaucet(contracts);

  const pushTelemetry = useCallback((entry: Omit<TxTelemetry, 'id' | 'timestamp'>) => {
    const item: TxTelemetry = {
      ...entry,
      id: `live-tx-${Date.now()}-${Math.random().toString(16).slice(2, 7)}`,
      timestamp: Math.floor(Date.now() / 1000),
    };
    setTelemetry((prev) => [item, ...prev].slice(0, 12));
  }, []);

  const scope = useMemo(createRefreshScope, [address, buyerAddressInput, contracts, enabled, chainId]);
  const refresh = useCallback(async (background = false) => {
    const request = scope.begin(background);
    if (!request) return;
    const client = config.getClient({ chainId: monadTestnet.id });
    setIsRefreshing(true);
    try {
      const [totalRaw, graceRaw] = await Promise.all([
        readContract(client, { ...contracts.InvoiceNFT, functionName: 'totalInvoices' }) as Promise<bigint>,
        readContract(client, { ...contracts.FactoringMarket, functionName: 'gracePeriod' }) as Promise<bigint>,
      ]);

      const graceNum = Number(graceRaw);
      if (!request.current()) return;
      let balance = 0;
      let allowance = 0n;
      let profile = emptyBuyer;

      if (address) {
        const [balRaw, allowRaw] = await Promise.all([
          readContract(client, {
            ...contracts.MockUSDC,
            functionName: 'balanceOf',
            args: [address],
          }) as Promise<bigint>,
          readContract(client, {
            ...contracts.MockUSDC,
            functionName: 'allowance',
            args: [address, contracts.FactoringMarket.address],
          }) as Promise<bigint>,
        ]);
        if (!request.current()) return;
        balance = toUsdcNumber(balRaw);
        allowance = allowRaw;
      }

      const activeBuyer = isAddress(buyerAddressInput.trim())
        ? getAddress(buyerAddressInput.trim())
        : address ?? null;

      if (activeBuyer) {
        const prof = (await readContract(client, {
          ...contracts.ReputationRegistry,
          functionName: 'getBuyerProfile',
          args: [activeBuyer],
        })) as OnChainBuyerProfile;
        if (!request.current()) return;
        profile = {
          address: activeBuyer,
          name: prof.isVerifiedDAO
            ? `DAO ${shortHash(activeBuyer)}`
            : `Kayıtsız (${shortHash(activeBuyer)})`,
          snapshotTwabUsdc: toUsdcNumber(prof.twabSnapshotUSDC),
          settledCount: Number(prof.settledCount),
          uniqueSuppliers: Number(prof.uniqueSuppliers),
          uniqueSupplierAddresses: [],
          blacklisted: prof.isBlacklisted,
          creditUsedUsdc: toUsdcNumber(prof.activeExposureUSDC),
        };
      }

      const total = Number(totalRaw);
      const nextInvoices: InvoiceRecord[] = [];
      const nextAuctions: AuctionRecord[] = [];

      const count = Math.min(total, 25);
      for (let tokenId = total; tokenId >= Math.max(1, total - count + 1); tokenId -= 1) {
        if (!request.current()) return;
        const idBig = BigInt(tokenId);
        const [inv, owner, auc] = await Promise.all([
          readContract(client, {
            ...contracts.InvoiceNFT,
            functionName: 'getInvoice',
            args: [idBig],
          }) as Promise<OnChainInvoice>,
          readContract(client, {
            ...contracts.InvoiceNFT,
            functionName: 'ownerOf',
            args: [idBig],
          }) as Promise<Address>,
          readContract(client, {
            ...contracts.FactoringMarket,
            functionName: 'getAuction',
            args: [idBig],
          }) as Promise<OnChainAuction>,
        ]);

        const status = STATUS_MAP[Number(inv.status)] ?? 'Pending';
        const auctionId = status === 'InAuction' || auc.active ? `auc-${tokenId}` : undefined;

        nextInvoices.push({
          id: `inv-${tokenId}`,
          tokenId,
          supplier: inv.supplier,
          buyer: inv.buyer,
          invoiceNumber: `NFT-${tokenId}`,
          amountUsdc: toUsdcNumber(inv.faceValue),
          dueDate: Number(inv.dueDate),
          canonicalHash: inv.fingerprint,
          status,
          nftOwner: owner,
          createdAt: Number(inv.createdAt),
          auctionId,
          gracePeriodSec: graceNum,
        });

        if (auc.active) {
          const bids: BidEntry[] = [];
          if (auc.bestBidder && auc.bestBidder.toLowerCase() !== zeroAddress.toLowerCase()) {
            bids.push({
              id: `bid-${tokenId}-best`,
              bidder: auc.bestBidder,
              bidderLabel: shortHash(auc.bestBidder),
              discountBps: Number(auc.bestDiscountBps),
              netPayoutUsdc: toUsdcNumber(auc.bestBidAmount),
              timestamp: Math.floor(Date.now() / 1000),
              finalityMs: 0,
              txHash: '',
            });
          }
          nextAuctions.push({
            id: `auc-${tokenId}`,
            invoiceId: `inv-${tokenId}`,
            tokenId,
            faceValueUsdc: toUsdcNumber(inv.faceValue),
            minDiscountBps: 1,
            startedAt: Number(inv.createdAt),
            endsAt: Number(auc.endTime),
            status: 'Open',
            bids,
          });
        }
      }

      if (!request.current()) return;
      setGracePeriodSec(graceNum);
      setWalletUsdcBalance(balance);
      setWalletAllowance(allowance);
      setBuyerProfile(profile);
      setInvoices(nextInvoices);
      setAuctions(nextAuctions);
      setLastError(null);
    } catch (error) {
      if (request.current()) setLastError(formatContractError(error).message);
    } finally {
      if (request.finish()) {
        setIsRefreshing(false);
        setIsLoading(false);
      }
    }
  }, [address, buyerAddressInput, contracts, emptyBuyer, scope]);

  useEffect(() => {
    setWalletUsdcBalance(0);
    setWalletAllowance(0n);
  }, [address, chainId, enabled]);

  useEffect(() => {
    setLastError(null);
    setBuyerProfile(emptyBuyer);
    if (!enabled) {
      setIsRefreshing(false);
      setIsLoading(false);
      return;
    }
    const deactivate = scope.activate();
    setIsLoading(true);
    void refresh();
    const id = window.setInterval(() => {
      void refresh(true);
    }, 15000);
    return () => {
      deactivate();
      window.clearInterval(id);
    };
  }, [enabled, refresh, scope, emptyBuyer]);

  const mintInvoice = useCallback(
    async (input: MintInvoiceInput) => {
      if (!address) {
        pushTelemetry({
          action: 'mintInvoice',
          status: 'Reverted',
          finalityMs: 0,
          txHash: '',
          summary: 'İşlem için önce cüzdanı bağlayın.',
        });
        return;
      }
      setBusyAction('mintInvoice');
      const normalized = normalizeInvoiceNumber(input.invoiceNumber);
      const faceValueWei = parseUnits(input.amountUsdc.toString(), 6);
      const dueBig = BigInt(Math.floor(input.dueDateUnix));
      const buyerAddr = getAddress(input.buyer);
      let digest: Hash | undefined;
      try {
        digest = fingerprint(address, buyerAddr, normalized, faceValueWei, dueBig);
        const res = await mintMut.mutateAsync([buyerAddr, faceValueWei, dueBig, digest]);
        pushTelemetry({
          action: 'mintInvoice',
          status: 'Finalized',
          finalityMs: res.ms,
          txHash: res.receipt.transactionHash,
          explorerUrl: res.explorer,
          summary: `Fatura basıldı (${normalized}) · ${formatUsdc(input.amountUsdc)} · Hash: ${shortHash(digest)}`,
        });
        await refresh();
      } catch (error) {
        const parsed = formatContractError(error);
        pushTelemetry({
          action: 'mintInvoice',
          status: 'Reverted',
          finalityMs: 0,
          txHash: '',
          summary: parsed.message,
          detail: parsed.code === 'DuplicateInvoiceFingerprint' && digest ? digest : parsed.code,
        });
      } finally {
        setBusyAction(null);
      }
    },
    [address, mintMut, pushTelemetry, refresh],
  );

  const verifyInvoice = useCallback(
    async (invoiceId: string) => {
      const tokenId = Number(invoiceId.replace('inv-', ''));
      setBusyAction('verifyInvoice');
      try {
        const res = await verifyMut.mutateAsync([BigInt(tokenId)]);
        pushTelemetry({
          action: 'verifyInvoice',
          status: 'Finalized',
          finalityMs: res.ms,
          txHash: res.receipt.transactionHash,
          explorerUrl: res.explorer,
          summary: `Fatura #${tokenId} DAO tarafından onaylandı (Verified).`,
        });
        await refresh();
      } catch (error) {
        const parsed = formatContractError(error);
        pushTelemetry({
          action: 'verifyInvoice',
          status: 'Reverted',
          finalityMs: 0,
          txHash: '',
          summary: parsed.message,
          detail: parsed.code,
        });
      } finally {
        setBusyAction(null);
      }
    },
    [pushTelemetry, refresh, verifyMut],
  );

  const startAuction = useCallback(
    async (invoiceId: string, maxDiscountBps = 500, durationSec = 300) => {
      const tokenId = Number(invoiceId.replace('inv-', ''));
      setBusyAction('listInvoice');
      try {
        const res = await listMut.mutateAsync([BigInt(tokenId), maxDiscountBps, BigInt(durationSec)]);
        pushTelemetry({
          action: 'listInvoice',
          status: 'Finalized',
          finalityMs: res.ms,
          txHash: res.receipt.transactionHash,
          explorerUrl: res.explorer,
          summary: `Fatura #${tokenId} ters açık artırmaya açıldı (max ${maxDiscountBps} bps · ${durationSec}sn).`,
        });
        await refresh();
      } catch (error) {
        const parsed = formatContractError(error);
        pushTelemetry({
          action: 'listInvoice',
          status: 'Reverted',
          finalityMs: 0,
          txHash: '',
          summary: parsed.message,
          detail: parsed.code,
        });
      } finally {
        setBusyAction(null);
      }
    },
    [listMut, pushTelemetry, refresh],
  );

  const ensureAllowance = useCallback(
    async (requiredWei: bigint) => {
      if (walletAllowance >= requiredWei) return true;
      const res = await approveMut.mutateAsync([contracts.FactoringMarket.address, requiredWei]);
      pushTelemetry({
        action: 'approve',
        status: 'Finalized',
        finalityMs: res.ms,
        txHash: res.receipt.transactionHash,
        explorerUrl: res.explorer,
        summary: `MockUSDC izni verildi (${formatUsdc(toUsdcNumber(requiredWei))}).`,
      });
      setWalletAllowance(requiredWei);
      return true;
    },
    [approveMut, contracts.FactoringMarket.address, pushTelemetry, walletAllowance],
  );

  const placeBid = useCallback(
    async (auctionId: string, discountBps: number) => {
      const tokenId = Number(auctionId.replace('auc-', ''));
      const invoice = invoices.find((i) => i.tokenId === tokenId);
      setBusyAction('placeBid');
      try {
        if (invoice) {
          const faceWei = parseUnits(invoice.amountUsdc.toString(), 6);
          const payoutWei = (faceWei * BigInt(10000 - discountBps)) / 10000n;
          await ensureAllowance(payoutWei);
        }
        const res = await bidMut.mutateAsync([BigInt(tokenId), discountBps]);
        pushTelemetry({
          action: 'placeBid',
          status: 'Finalized',
          finalityMs: res.ms,
          txHash: res.receipt.transactionHash,
          explorerUrl: res.explorer,
          summary: `#${tokenId} için ${discountBps} bps teklif verildi (varsa önceki teklif anında iade edildi).`,
        });
        await refresh();
      } catch (error) {
        const parsed = formatContractError(error);
        pushTelemetry({
          action: 'placeBid',
          status: 'Reverted',
          finalityMs: 0,
          txHash: '',
          summary: parsed.message,
          detail: parsed.code,
        });
      } finally {
        setBusyAction(null);
      }
    },
    [bidMut, ensureAllowance, invoices, pushTelemetry, refresh],
  );

  const finalizeAuction = useCallback(
    async (invoiceId: string) => {
      const tokenId = Number(invoiceId.replace('inv-', ''));
      setBusyAction('finalizeAuction');
      try {
        const res = await finalizeMut.mutateAsync([BigInt(tokenId)]);
        pushTelemetry({
          action: 'finalizeAuction',
          status: 'Finalized',
          finalityMs: res.ms,
          txHash: res.receipt.transactionHash,
          explorerUrl: res.explorer,
          summary: `Fatura #${tokenId} atomik olarak sonuçlandırıldı (finalizeAuction).`,
        });
        await refresh();
      } catch (error) {
        const parsed = formatContractError(error);
        pushTelemetry({
          action: 'finalizeAuction',
          status: 'Reverted',
          finalityMs: 0,
          txHash: '',
          summary: parsed.message,
          detail: parsed.code,
        });
      } finally {
        setBusyAction(null);
      }
    },
    [finalizeMut, pushTelemetry, refresh],
  );

  const settleInvoice = useCallback(
    async (invoiceId: string) => {
      const tokenId = Number(invoiceId.replace('inv-', ''));
      const invoice = invoices.find((i) => i.tokenId === tokenId);
      setBusyAction('settleInvoice');
      try {
        if (invoice) {
          const faceWei = parseUnits(invoice.amountUsdc.toString(), 6);
          await ensureAllowance(faceWei);
        }
        const res = await settleMut.mutateAsync([BigInt(tokenId)]);
        pushTelemetry({
          action: 'settleInvoice',
          status: 'Finalized',
          finalityMs: res.ms,
          txHash: res.receipt.transactionHash,
          explorerUrl: res.explorer,
          summary: `Fatura #${tokenId} ödendi (settleInvoice) ve alıcı kredi skoru güncellendi.`,
        });
        await refresh();
      } catch (error) {
        const parsed = formatContractError(error);
        pushTelemetry({
          action: 'settleInvoice',
          status: 'Reverted',
          finalityMs: 0,
          txHash: '',
          summary: parsed.message,
          detail: parsed.code,
        });
      } finally {
        setBusyAction(null);
      }
    },
    [ensureAllowance, invoices, pushTelemetry, refresh, settleMut],
  );

  const reportDefault = useCallback(
    async (invoiceId: string) => {
      const tokenId = Number(invoiceId.replace('inv-', ''));
      setBusyAction('reportDefault');
      try {
        const res = await defaultMut.mutateAsync([BigInt(tokenId)]);
        pushTelemetry({
          action: 'reportDefault',
          status: 'Finalized',
          finalityMs: res.ms,
          txHash: res.receipt.transactionHash,
          explorerUrl: res.explorer,
          summary: `Fatura #${tokenId} temerrüt bildirildi — alıcı DAO kara listeye alındı.`,
        });
        await refresh();
      } catch (error) {
        const parsed = formatContractError(error);
        pushTelemetry({
          action: 'reportDefault',
          status: 'Reverted',
          finalityMs: 0,
          txHash: '',
          summary: parsed.message,
          detail: parsed.code,
        });
      } finally {
        setBusyAction(null);
      }
    },
    [defaultMut, pushTelemetry, refresh],
  );

  const claimFaucet = useCallback(
    async (amountUsdc = 10000) => {
      setBusyAction('faucet');
      try {
        const res = await faucetMut.mutateAsync([parseUnits(String(amountUsdc), 6)]);
        pushTelemetry({
          action: 'faucet',
          status: 'Finalized',
          finalityMs: res.ms,
          txHash: res.receipt.transactionHash,
          explorerUrl: res.explorer,
          summary: `${formatUsdc(amountUsdc)} test bakiyesi cüzdana aktarıldı.`,
        });
        await refresh();
      } catch (error) {
        const parsed = formatContractError(error);
        pushTelemetry({
          action: 'faucet',
          status: 'Reverted',
          finalityMs: 0,
          txHash: '',
          summary: parsed.message,
          detail: parsed.code,
        });
      } finally {
        setBusyAction(null);
      }
    },
    [faucetMut, pushTelemetry, refresh],
  );

  const dismissTelemetry = useCallback((id: string) => {
    setTelemetry((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const walletAddr = address ?? DEFAULT_FALLBACK_BUYER;
  const activeBuyerAddr = buyerProfile.address;

  const actors: ActorWallet[] = [
    {
      id: 'live-supplier',
      role: 'supplier',
      label: address ? `Cüzdanım (${shortHash(address)})` : 'Cüzdan Bağlı Değil',
      address: walletAddr,
      usdcBalance: walletUsdcBalance,
    },
    {
      id: 'live-buyer',
      role: 'buyer',
      label: buyerProfile.name,
      address: activeBuyerAddr,
      usdcBalance: buyerProfile.snapshotTwabUsdc,
    },
    {
      id: 'live-financier',
      role: 'financier',
      label: address ? `Cüzdanım (${shortHash(address)})` : 'Cüzdan Bağlı Değil',
      address: walletAddr,
      usdcBalance: walletUsdcBalance,
    },
  ];

  const liveState: VerivoState = {
    actors,
    buyer: buyerProfile,
    invoices,
    auctions,
    telemetry,
    nextTokenId: invoices.length + 1,
    nextAuctionId: auctions.length + 1,
    nextBidId: 1,
    txCounter: telemetry.length,
  };

  return {
    liveState,
    connectedAddress: address,
    isConnected,
    isCorrectChain,
    walletUsdcBalance,
    buyerAddressInput,
    setBuyerAddressInput,
    gracePeriodSec,
    isLoading,
    isRefreshing,
    lastError,
    busyAction,
    refresh,
    mintInvoice,
    verifyInvoice,
    startAuction,
    placeBid,
    finalizeAuction,
    settleInvoice,
    reportDefault,
    claimFaucet,
    dismissTelemetry,
  };
}
