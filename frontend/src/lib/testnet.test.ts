import assert from 'node:assert/strict'
import test from 'node:test'
import { createPublicClient, http, toHex } from 'viem'
import { monadTestnet } from 'viem/chains'
import { loadDeployment } from './deployment.server'
import { fingerprint } from './fingerprint'

// Read-only checks. No signer or wallet connection is needed.
test('Monad Testnet deployment wiring and canonical fingerprint', async () => {
  const deployed = loadDeployment()
  const client = createPublicClient({
    chain: monadTestnet,
    transport: http(process.env.NEXT_PUBLIC_MONAD_RPC_URL || 'https://monad-testnet.drpc.org')
  })
  assert.equal(await client.getChainId(), monadTestnet.id)
  for (const contract of Object.values(deployed)) {
    const code = await client.getCode({ address: contract.address })
    assert.ok(code && code !== '0x', contract.address)
  }
  const { FactoringMarket, InvoiceNFT, ReputationRegistry, MockUSDC } = deployed
  for (const [functionName, target] of Object.entries({
    invoiceNFT: InvoiceNFT, reputationRegistry: ReputationRegistry, usdc: MockUSDC
  })) {
    assert.equal(await client.readContract({ ...FactoringMarket, functionName }), target.address)
  }
  for (const contract of [InvoiceNFT, ReputationRegistry]) {
    assert.equal(await client.readContract({ ...contract, functionName: 'market' }), FactoringMarket.address)
  }
  assert.equal(await client.readContract({ ...FactoringMarket, functionName: 'gracePeriod' }), 30n)
  assert.equal(await client.readContract({ ...MockUSDC, functionName: 'decimals' }), 6)
  const args = [toHex(1, {size:20}), toHex(2, {size:20}), 'INV-42', 2000000000n, 1900000000n] as const
  assert.equal(await client.readContract({ ...InvoiceNFT, functionName: 'computeFingerprint', args }),
    fingerprint(...args))
  const registered = await client.readContract({
    ...InvoiceNFT, functionName: 'fingerprintUsed', args: [fingerprint(...args)]
  })
  assert.equal(typeof registered, 'boolean')
})
