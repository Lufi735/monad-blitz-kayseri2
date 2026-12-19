'use client'

import type { Address, Hex } from 'viem'
import type { Deployment } from '../lib/contracts'
import { useTrustRead, useTrustWrite } from './useTrustInvoice'

export function useAllowance(contracts: Deployment, owner: Address, spender: Address, live = false) {
  return useTrustRead<bigint>(contracts, 'MockUSDC', 'allowance', [owner, spender], live)
}

export function useApprove(contracts: Deployment) {
  return useTrustWrite<[spender: Address, value: bigint]>(contracts, 'MockUSDC', 'approve')
}

export function useBalanceOf(contracts: Deployment, account: Address, live = false) {
  return useTrustRead<bigint>(contracts, 'MockUSDC', 'balanceOf', [account], live)
}

export function useDecimals(contracts: Deployment) {
  return useTrustRead<number>(contracts, 'MockUSDC', 'decimals')
}

export function useFaucet(contracts: Deployment) {
  return useTrustWrite<[amount: bigint]>(contracts, 'MockUSDC', 'faucet')
}

export function useCanFinance(contracts: Deployment, buyer: Address, amount: bigint, live = false) {
  return useTrustRead<boolean>(contracts, 'ReputationRegistry', 'canFinance', [buyer, amount], live)
}

export function useGetAvailableCredit(contracts: Deployment, buyer: Address, live = false) {
  return useTrustRead<bigint>(contracts, 'ReputationRegistry', 'getAvailableCredit', [buyer], live)
}

export function useGetBuyerProfile(contracts: Deployment, buyer: Address, live = false) {
  return useTrustRead<{ twabSnapshotUSDC: bigint; activeExposureUSDC: bigint; twabUpdatedAt: bigint; settledCount: number; uniqueSuppliers: number; defaultCount: number; isVerifiedDAO: boolean; isBlacklisted: boolean }>(contracts, 'ReputationRegistry', 'getBuyerProfile', [buyer], live)
}

export function useGetCreditLimit(contracts: Deployment, buyer: Address, live = false) {
  return useTrustRead<bigint>(contracts, 'ReputationRegistry', 'getCreditLimit', [buyer], live)
}

export function useGetTier(contracts: Deployment, buyer: Address, live = false) {
  return useTrustRead<number>(contracts, 'ReputationRegistry', 'getTier', [buyer], live)
}

export function useGetTierBps(contracts: Deployment, buyer: Address, live = false) {
  return useTrustRead<bigint>(contracts, 'ReputationRegistry', 'getTierBps', [buyer], live)
}

export function useHasSettledWithSupplier(contracts: Deployment, arg0: Address, arg1: Address, live = false) {
  return useTrustRead<boolean>(contracts, 'ReputationRegistry', 'hasSettledWithSupplier', [arg0, arg1], live)
}

export function useFingerprintUsed(contracts: Deployment, arg0: Hex, live = false) {
  return useTrustRead<boolean>(contracts, 'InvoiceNFT', 'fingerprintUsed', [arg0], live)
}

export function useGetInvoice(contracts: Deployment, tokenId: bigint, live = false) {
  return useTrustRead<{ fingerprint: Hex; supplier: Address; dueDate: bigint; createdAt: number; buyer: Address; faceValue: bigint; status: number }>(contracts, 'InvoiceNFT', 'getInvoice', [tokenId], live)
}

export function useMintInvoice(contracts: Deployment) {
  return useTrustWrite<[buyer: Address, faceValue: bigint, dueDate: bigint, fingerprint: Hex]>(contracts, 'InvoiceNFT', 'mintInvoice')
}

export function useOwnerOf(contracts: Deployment, tokenId: bigint, live = false) {
  return useTrustRead<Address>(contracts, 'InvoiceNFT', 'ownerOf', [tokenId], live)
}

export function useTotalInvoices(contracts: Deployment, live = false) {
  return useTrustRead<bigint>(contracts, 'InvoiceNFT', 'totalInvoices', [], live)
}

export function useVerifyInvoice(contracts: Deployment) {
  return useTrustWrite<[tokenId: bigint]>(contracts, 'InvoiceNFT', 'verifyInvoice')
}

export function useCancelAuction(contracts: Deployment) {
  return useTrustWrite<[tokenId: bigint]>(contracts, 'FactoringMarket', 'cancelAuction')
}

export function useFinalizeAuction(contracts: Deployment) {
  return useTrustWrite<[tokenId: bigint]>(contracts, 'FactoringMarket', 'finalizeAuction')
}

export function useGetAuction(contracts: Deployment, tokenId: bigint, live = true) {
  return useTrustRead<{ seller: Address; endTime: bigint; maxDiscountBps: number; bestDiscountBps: number; bestBidder: Address; bestBidAmount: bigint; active: boolean }>(contracts, 'FactoringMarket', 'getAuction', [tokenId], live)
}

export function useGracePeriod(contracts: Deployment, live = false) {
  return useTrustRead<bigint>(contracts, 'FactoringMarket', 'gracePeriod', [], live)
}

export function useListInvoice(contracts: Deployment) {
  return useTrustWrite<[tokenId: bigint, maxDiscountBps: number, duration: bigint]>(contracts, 'FactoringMarket', 'listInvoice')
}

export function usePlaceBid(contracts: Deployment) {
  return useTrustWrite<[tokenId: bigint, discountBps: number]>(contracts, 'FactoringMarket', 'placeBid')
}

export function useReportDefault(contracts: Deployment) {
  return useTrustWrite<[tokenId: bigint]>(contracts, 'FactoringMarket', 'reportDefault')
}

export function useSettleInvoice(contracts: Deployment) {
  return useTrustWrite<[tokenId: bigint]>(contracts, 'FactoringMarket', 'settleInvoice')
}
