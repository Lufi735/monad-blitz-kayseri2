import { getAddress, isAddress, zeroAddress, type Abi, type Address } from 'viem'
import { monadTestnet } from 'viem/chains'

const names = ['InvoiceNFT','ReputationRegistry','FactoringMarket','MockUSDC'] as const
export type ContractName = typeof names[number]
export type Deployment = Record<ContractName, { address: Address; abi: Abi }>

function record(x: unknown): x is Record<string, unknown> {
  return !!x && typeof x === 'object' && !Array.isArray(x)
}

export function parseDeployment(data: unknown): Deployment {
  if (!record(data) || data.chainId !== monadTestnet.id || !record(data.addresses) || !record(data.abis))
    throw new Error('Monad Testnet dağıtımı bekleniyor')
  const result = {} as Deployment
  const seen = new Set<Address>()
  for (const name of names) {
    const raw = data.addresses[name]
    if (raw === null) throw new Error(name + ' dağıtım adresi henüz yayımlanmadı')
    if (typeof raw !== 'string' || !isAddress(raw))
      throw new Error(name + ' adresi geçersiz')
    const address = getAddress(raw)
    if (seen.has(address) || address === zeroAddress) throw new Error(name + ' adresi kullanılamaz')
    seen.add(address)
    const abi = data.abis[name]
    if (!Array.isArray(abi) || !abi.every(entry => record(entry) && typeof entry.type === 'string') ||
        !abi.some(entry => entry.type === 'function') ||
        abi.some(entry => entry.type === 'function' && (!entry.name || !Array.isArray(entry.inputs) ||
          !Array.isArray(entry.outputs) || !['view','pure','payable','nonpayable'].includes(entry.stateMutability))))
      throw new Error(name + ' ABI geçersiz')
    result[name] = { address, abi }
  }
  return result
}
