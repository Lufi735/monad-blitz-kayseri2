'use client'

import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useReadContract, useWalletClient } from 'wagmi'
import { encodeFunctionData } from 'viem'
import { prepareTransactionRequest, simulateContract } from 'viem/actions'
import { config, monadTestnet } from '../lib/chains'
import type { ContractName, Deployment } from '../lib/contracts'
import { sendSync } from '../lib/sync'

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
      const raw = await wallet.signTransaction({ ...request, account, chain: monadTestnet })
      return sendSync(client, raw)
    },
    onSuccess: () => cache.invalidateQueries({ queryKey: ['readContract'] })
  })
}
