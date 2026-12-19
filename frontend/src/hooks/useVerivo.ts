'use client'

import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useReadContract, useWalletClient } from 'wagmi'
import { encodeFunctionData, type Hash } from 'viem'
import { prepareTransactionRequest, simulateContract, waitForTransactionReceipt } from 'viem/actions'
import { config, monadTestnet } from '../lib/chains'
import type { ContractName, Deployment } from '../lib/contracts'
import { sendSync } from '../lib/sync'

import { signOnce } from '../lib/signing'

const chainId = monadTestnet.id
export function useVerivoRead<Result = unknown>(contracts: Deployment, name: ContractName, functionName: string,
  args: readonly unknown[] = [], live = false) {
  return useReadContract({
    ...contracts[name], chainId, functionName, args,
    query: { select: (value) => value as Result, refetchInterval: live ? monadTestnet.blockTime : false }
  })
}

export function useVerivoWrite<Args extends readonly unknown[] = readonly unknown[]>(contracts: Deployment, name: ContractName, functionName: string) {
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
      const writeFallback = async () => {
        const hash: Hash = await wallet.writeContract({ account, address, abi, functionName, args, chain: monadTestnet })
        const start = performance.now()
        const receipt = await waitForTransactionReceipt(client, { hash })
        const ms = Math.round(performance.now() - start)
        if (receipt.status !== 'success') {
          throw new Error('İşlem zincir üstünde revert edildi')
        }
        return { receipt, ms, explorer: monadTestnet.blockExplorers.default.url + '/tx/' + hash }
      }
      // Browser JSON-RPC wallets (e.g. MetaMask) reject eth_signTransaction with -32602 ("Missing or invalid parameters").
      if (wallet.account.type !== 'local') {
        return writeFallback()
      }
      const request = await prepareTransactionRequest(client, { account, to: address, data, chain: monadTestnet })
      return signOnce(
        () => wallet.signTransaction({ ...request, account, chain: monadTestnet }),
        raw => sendSync(client, raw),
        writeFallback
      )
    },
    onSuccess: () => cache.invalidateQueries({ queryKey: ['readContract'] })
  })
}
