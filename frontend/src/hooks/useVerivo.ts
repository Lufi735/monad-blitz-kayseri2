'use client'

import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useReadContract, useWalletClient } from 'wagmi'
import { encodeFunctionData, type Hash } from 'viem'
import {
  estimateContractGas,
  estimateFeesPerGas,
  prepareTransactionRequest,
  simulateContract,
  waitForTransactionReceipt,
} from 'viem/actions'
import { config, monadTestnet } from '../lib/chains'
import type { ContractName, Deployment } from '../lib/contracts'
import { sendSync } from '../lib/sync'
import { signOnce } from '../lib/signing'

const chainId = monadTestnet.id

function isTransportOrRateLimitError(error: unknown): boolean {
  const seen = new Set<object>()
  let cur: unknown = error
  while (cur && typeof cur === 'object') {
    if (seen.has(cur)) break
    seen.add(cur)
    const { name, message, status, code, cause } = cur as {
      name?: string
      message?: string
      status?: number
      code?: unknown
      cause?: unknown
    }
    if (
      status === 429 ||
      code === -32005 ||
      code === 429 ||
      name === 'HttpRequestError' ||
      name === 'TimeoutError' ||
      name === 'LimitExceededRpcError'
    ) {
      return true
    }
    if (
      typeof message === 'string' &&
      /429|rate limit|exceeds defined limit|too many requests|failed to fetch|network error|timeout/i.test(message)
    ) {
      return true
    }
    cur = cause
  }
  return false
}

export function useVerivoRead<Result = unknown>(
  contracts: Deployment,
  name: ContractName,
  functionName: string,
  args: readonly unknown[] = [],
  live = false,
) {
  return useReadContract({
    ...contracts[name],
    chainId,
    functionName,
    args,
    query: {
      select: (value) => value as Result,
      refetchInterval: live ? 2000 : false,
    },
  })
}

export function useVerivoWrite<Args extends readonly unknown[] = readonly unknown[]>(
  contracts: Deployment,
  name: ContractName,
  functionName: string,
) {
  const client = config.getClient({ chainId })
  const { data: wallet } = useWalletClient()
  const cache = useQueryClient()
  return useMutation({
    retry: false,
    mutationFn: async (args: Args) => {
      if (!wallet || (await wallet.getChainId()) !== chainId) {
        throw new Error('Cüzdanı Monad Testnet ağına bağlayın')
      }
      const { address, abi } = contracts[name]
      const account = wallet.account.address
      const data = encodeFunctionData({ abi, functionName, args })

      // Simulate first so real contract reverts fail immediately without opening a wallet popup.
      // If public RPCs are rate-limited (429), fall back to the wallet's own RPC or proceed directly.
      try {
        await simulateContract(client, { account, address, abi, functionName, args })
      } catch (simErr) {
        if (!isTransportOrRateLimitError(simErr)) throw simErr
        try {
          await simulateContract(wallet, { account, address, abi, functionName, args })
        } catch (walletSimErr) {
          if (!isTransportOrRateLimitError(walletSimErr)) throw walletSimErr
        }
      }

      const writeFallback = async () => {
        // Pre-estimate gas & EIP-1559 fees via our healthy Ankr/OnFinality RPC client
        // so MetaMask doesn't stall if its own built-in Monad Testnet RPC is rate-limited (429).
        let gas: bigint | undefined
        let maxFeePerGas: bigint | undefined
        let maxPriorityFeePerGas: bigint | undefined
        try {
          const [estGas, fees] = await Promise.all([
            estimateContractGas(client, { account, address, abi, functionName, args }),
            estimateFeesPerGas(client),
          ])
          gas = (estGas * 120n) / 100n
          maxFeePerGas = fees.maxFeePerGas
          maxPriorityFeePerGas = fees.maxPriorityFeePerGas
        } catch {
          // Fall back to wallet estimation if pre-estimation fails transiently.
        }

        const hash: Hash = await wallet.writeContract({
          account,
          address,
          abi,
          functionName,
          args,
          chain: monadTestnet,
          ...(gas ? { gas } : {}),
          ...(maxFeePerGas ? { maxFeePerGas } : {}),
          ...(maxPriorityFeePerGas ? { maxPriorityFeePerGas } : {}),
        })
        const start = performance.now()
        let receipt
        try {
          receipt = await waitForTransactionReceipt(client, {
            hash,
            pollingInterval: 500,
            timeout: 45_000,
          })
        } catch {
          receipt = await waitForTransactionReceipt(wallet, {
            hash,
            pollingInterval: 500,
            timeout: 45_000,
          })
        }
        const ms = Math.round(performance.now() - start)
        if (receipt.status !== 'success') {
          throw new Error('İşlem zincir üstünde revert edildi')
        }
        return {
          receipt,
          ms,
          explorer: monadTestnet.blockExplorers.default.url + '/tx/' + hash,
        }
      }

      // Browser JSON-RPC wallets (MetaMask/Phantom/Rabby) reject eth_signTransaction with -32602/-32601.
      if (wallet.account.type !== 'local') {
        return writeFallback()
      }

      const request = await prepareTransactionRequest(client, {
        account,
        to: address,
        data,
        chain: monadTestnet,
      })
      return signOnce(
        () => wallet.signTransaction({ ...request, account, chain: monadTestnet }),
        (raw) => sendSync(client, raw),
        writeFallback,
      )
    },
    onSuccess: () => cache.invalidateQueries({ queryKey: ['readContract'] }),
  })
}
