import { keccak256, parseTransaction, type Client, type Hex, type Transport } from 'viem'
import { sendRawTransactionSync } from 'viem/actions'
import { monadTestnet } from 'viem/chains'

export async function sendSync(client: Client<Transport, typeof monadTestnet>, raw: Hex) {
  if (parseTransaction(raw).chainId !== monadTestnet.id || client.chain.id !== monadTestnet.id)
    throw new Error('Monad Testnet gerekli')
  const hash = keccak256(raw)
  const start = performance.now()
  const receipt = await sendRawTransactionSync(client, { serializedTransaction: raw, throwOnReceiptRevert: true })
  const ms = Math.round(performance.now() - start)
  if (receipt.transactionHash !== hash || receipt.status !== 'success')
    throw new Error('İşlem makbuzu doğrulanamadı')
  return { receipt, ms, explorer: monadTestnet.blockExplorers.default.url + '/tx/' + hash }
}
