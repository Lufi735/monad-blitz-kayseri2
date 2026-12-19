import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createClient, custom, keccak256, serializeTransaction, toHex, zeroAddress } from 'viem'
import { monadTestnet } from 'viem/chains'
import { fingerprint } from './fingerprint'
import { parseDeployment } from './contracts'
import { sendSync } from './sync'

const supplier = toHex(1, { size: 20 })
test('canonical Solidity vector', () => {
  assert.equal(fingerprint(supplier, ' inv-４２ '),
    '0xd6eb06aba41a6ad21393a9206cb327fa5481a49087bae008506a666d4e3b3806')
  assert.notEqual(fingerprint(supplier, 'A'), fingerprint(toHex(2, {size:20}), 'A'))
  assert.throws(() => fingerprint(supplier, '  '))
})

test('deployment requires distinct testnet contracts and ABIs', () => {
  const contracts = Object.fromEntries(['InvoiceNFT','ReputationRegistry','FactoringMarket','MockUSDC']
    .map((name,i) => [name, { address: toHex(i+1, {size:20}),
      abi: [{ type:'function', name:'example', inputs:[], outputs:[], stateMutability:'view' }] }]))
  const data = { chainId: monadTestnet.id, contracts }
  assert.equal(parseDeployment(data).InvoiceNFT.address, supplier)
  assert.throws(() => parseDeployment({...data, chainId: 1}))
  for (const address of [zeroAddress, contracts.MockUSDC.address]) {
    contracts.InvoiceNFT.address = address
    assert.throws(() => parseDeployment(data))
  }
  contracts.InvoiceNFT.address = supplier
  contracts.InvoiceNFT.abi = []
  assert.throws(() => parseDeployment(data))
})

const raw = (chainId: number) => serializeTransaction({type:'eip1559', chainId, to:supplier},
  { r: toHex(1,{size:32}), s: toHex(2,{size:32}), yParity:0 })
const tx = raw(monadTestnet.id)
const transactionHash = keccak256(tx)
function mock(status = '0x1', hash = transactionHash) {
  return createClient({ chain:monadTestnet, transport:custom({
    async request({method,params}: {method:string;params:unknown[]}) {
      assert.equal(method,'eth_sendRawTransactionSync')
      assert.deepEqual(params,[tx])
      return {status, transactionHash:hash, logs:[], type:'0x2'}
    }
  }) })
}
test('sync receipt and explorer', async () => {
  const result = await sendSync(mock(),tx)
  assert.ok(result.ms >= 0)
  assert.equal(result.explorer, monadTestnet.blockExplorers.default.url + '/tx/' + transactionHash)
})
test('wrong chain, revert and mismatched receipt fail', async () => {
  await assert.rejects(sendSync(mock(),raw(1)), /Testnet/)
  await assert.rejects(sendSync(mock('0x0'),tx), /revert/i)
  await assert.rejects(sendSync(mock('0x1',keccak256(raw(1))),tx), /makbuzu/)
})
