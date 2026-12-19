'use client'

import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useReadContract, useWalletClient } from 'wagmi'
import { encodeFunctionData, type Hash } from 'viem'
import { prepareTransactionRequest, simulateContract, waitForTransactionReceipt } from 'viem/actions'
import { config, monadTestnet } from '../lib/chains'
import type { ContractName, Deployment } from '../lib/contracts'
import { sendSync } from '../lib/sync'

function isUnsupportedSignTransactionError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false
  const err = error as { code?: number; name?: string; message?: string; cause?: unknown }
  if (err.code === 4001) return false // User rejected request — never fall back.
  if (err.code === -32601 || err.code === 4200 || err.name === 'MethodNotSupportedRpcError' || err.name === 'UnsupportedMethodError') {
    return true
  }
  if (typeof err.message === 'string' && /eth_signTransaction|method not found|does not exist|not supported|unsupported method/i.test(err.message)) {
    return true
  }
  return err.cause ? isUnsupportedSignTransactionError(err.cause) : false
}

const chainId = monadTestnet.id
export function useTrustRead<Result = unknown>(contracts: Deployment, name: ContractName, functionName: string,
  args: readonly unknown[] = [], live = false) {
  return useReadContract({
    ...contracts[name], chainId, functionName, args,
    query: { select: (value) => value as Result, refetchInterval: live ? monadTestnet.blockTime : false }
  })
}

export function useTrustWrite<Args extends readonly unknown[] = readonly unknown[]>(contracts: Deployment, name: ContractName, functionName: string) {
  const client = config.getClient({ chainId })
  const { data: wallet } = useWalletClient()
  const cache = useQueryClient()
  return useMutation({
    retry: false,
    mutationFn: async (args: Args) => {
      if (!wallet || await wallet.getChainId() !== chainId)
        throw new Error('Cüzdanı Monad Testnet ağına bağlayın')
      const { address, abi } = contracts[name]
      const account = wallet.account.address
      const data = encodeFunctionData({ abi, functionName, args })
      await simulateContract(client, { account, address, abi, functionName, args })
      const request = await prepareTransactionRequest(client, { account, to: address, data, chain: monadTestnet })
      try {
        const raw = await wallet.signTransaction({ ...request, account, chain: monadTestnet })
        return await sendSync(client, raw)
      } catch (error) {
        if (!isUnsupportedSignTransactionError(error)) throw error
        // Fallback for browser wallets (e.g., MetaMask) that do not implement eth_signTransaction.
        const start = performance.now()
        const hash: Hash = await wallet.writeContract({ account, address, abi, functionName, args, chain: monadTestnet })
        const receipt = await waitForTransactionReceipt(client, { hash })
        const ms = Math.round(performance.now() - start)
        if (receipt.status !== 'success') {
          throw new Error('İşlem zincir üstünde revert edildi')
        }
        return { receipt, ms, explorer: monadTestnet.blockExplorers.default.url + '/tx/' + hash }
      }
    },
    onSuccess: () => cache.invalidateQueries({ queryKey: ['readContract'] })
  })
}
