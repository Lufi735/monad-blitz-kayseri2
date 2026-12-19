import { encodeAbiParameters, getAddress, keccak256, stringToHex, type Address } from 'viem'

export function normalizeInvoiceNumber(value: string) {
  return value.normalize('NFKC').trim().replace(/\s+/gu, ' ').toUpperCase()
}

// InvoiceNFT.computeFingerprint expects a normalized number, USDC units and Unix seconds.
export function fingerprint(supplier: Address, buyer: Address, invoiceNumber: string,
  faceValue: bigint, dueDate: bigint) {
  const id = normalizeInvoiceNumber(invoiceNumber)
  if (!id) throw new Error('Fatura numarası boş olamaz')
  return keccak256(encodeAbiParameters(
    [{ type: 'address' }, { type: 'address' }, { type: 'bytes32' }, { type: 'uint128' }, { type: 'uint64' }],
    [getAddress(supplier), getAddress(buyer), keccak256(stringToHex(id)), faceValue, dueDate]
  ))
}
