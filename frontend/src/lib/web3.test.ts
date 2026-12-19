import { createRefreshScope } from './refreshScope'
import { signOnce } from './signing'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createClient, custom, keccak256, serializeTransaction, toHex, zeroAddress } from 'viem'
import { monadTestnet } from 'viem/chains'
import { computeCanonicalFingerprint } from '../components/panels/demoStore'
import { fingerprint } from './fingerprint'
import { parseDeployment } from './contracts'
import { sendSync } from './sync'

const supplier = toHex(1, { size: 20 })
test('canonical Solidity vector', () => {
  const buyer = toHex(2, {size:20})
  const digest = (id: string, amount = 2000000000n) => fingerprint(supplier, buyer, id, amount, 1900000000n)
  assert.equal(digest(' inv-４２ '),
    '0x5359ea49409a133b30d9a9cc41a3bb4c30c89ba2d21fe6cb2ac83da5dd287ca8')
  assert.notEqual(digest('A'), digest('A', 1n))
  assert.throws(() => digest('  '))
})

import { readFileSync } from 'node:fs'
test('deployment uses exported ABIs and requires distinct testnet addresses', () => {
  const data = JSON.parse(readFileSync('../deployments/monad-testnet.json', 'utf8'))
  const names = ['InvoiceNFT','ReputationRegistry','FactoringMarket','MockUSDC']
  for (const [i,name] of names.entries()) data.addresses[name] = toHex(i+1, {size:20})
  assert.equal(parseDeployment(data).InvoiceNFT.address, supplier)
  assert.throws(() => parseDeployment({...data, chainId: 1}))
  for (const address of [null, zeroAddress, data.addresses.MockUSDC]) {
    data.addresses.InvoiceNFT = address
    assert.throws(() => parseDeployment(data))
  }
  data.addresses.InvoiceNFT = supplier
  data.abis.InvoiceNFT = []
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

test('panel hooks match exported function mutability', () => {
  const { abis } = JSON.parse(readFileSync('../deployments/monad-testnet.json', 'utf8'))
  const source = readFileSync('src/hooks/panels.ts', 'utf8')
  const calls = [...source.matchAll(/return useVerivo(Read|Write).*?\(contracts, '(\w+)', '(\w+)'/g)]
  assert.equal(calls.length, source.match(/export function use/g)?.length)
  for (const [,kind,contract,name] of calls) {
    const fn = abis[contract].find((entry: {name:string; type:string}) =>
      entry.type === 'function' && entry.name === name)
    assert.ok(fn, name)
    assert.equal(kind, ['pure','view'].includes(fn.stateMutability) ? 'Read' : 'Write', name)
  }
})

test('supplier panel uses the Solidity vector including normalization and USDC decimals', () => {
  const input = {
    supplier, buyer: toHex(2, {size:20}), invoiceNumber: '  inv-４２ ',
    amountUsdc: 2000, dueDateUnix: 1900000000
  }
  assert.equal(computeCanonicalFingerprint(input),
    '0x5359ea49409a133b30d9a9cc41a3bb4c30c89ba2d21fe6cb2ac83da5dd287ca8')
  assert.equal(computeCanonicalFingerprint({...input, invoiceNumber:'A   B', amountUsdc:0.000001}),
    fingerprint(supplier, input.buyer, 'A B', 1n, 1900000000n))
})

test('rejections and unclear signing errors never open a second prompt', async () => {
  const cycle = { cause: {} }
  cycle.cause = cycle
  for (const error of [
    { name: 'MethodNotSupportedRpcError', cause: {code:4001} },
    { message: 'eth_signTransaction failed' }, cycle
  ]) {
    let calls = 0
    await assert.rejects(signOnce(async () => { throw error }, async () => ++calls, async () => ++calls),
      reason => reason === error)
    assert.equal(calls, 0)
  }
})

test('submission errors never trigger a wallet retry', async () => {
  let calls = 0
  const error = {code:-32601}
  await assert.rejects(signOnce(async () => tx, async () => { throw error }, async () => ++calls),
    reason => reason === error)
  assert.equal(calls, 0)
})

test('only explicit unsupported signing can select the alternate wallet path', async () => {
  assert.equal(await signOnce(async () => { throw {cause:{code:4200}} },
    async () => 'signed', async () => 'alternate'), 'alternate')
  assert.equal(await signOnce(async () => tx, async () => 'signed', async () => 'alternate'), 'signed')
})

test('a slow refresh cannot replace newer data or clear its loading state', () => {
  const scope = createRefreshScope()
  scope.activate()
  const slow = scope.begin()!
  assert.equal(scope.begin(true), undefined)
  const latest = scope.begin()!
  assert.equal(slow.current(), false)
  assert.equal(slow.finish(), false)
  assert.equal(latest.current(), true)
  assert.equal(latest.finish(), true)
  assert.ok(scope.begin(true))
})

test('view cleanup invalidates pending requests and callbacks, including after reactivation', () => {
  const scope = createRefreshScope()
  const close = scope.activate()
  const pending = scope.begin()!
  close()
  assert.equal(scope.begin(), undefined)
  assert.equal(pending.current(), false)
  scope.activate()
  const next = scope.begin()!
  assert.equal(pending.finish(), false)
  assert.equal(next.current(), true)
})
