import { encodeAbiParameters, getAddress, keccak256, stringToHex, type Address } from 'viem'

// v1 proposal pending InvoiceNFT. Only the digest leaves the form.
export function fingerprint(supplier: Address, invoiceNumber: string) {
  const id = invoiceNumber.normalize('NFKC').trim().replace(/\s+/gu, ' ').toUpperCase()
  if (!id) throw new Error('Fatura numarası boş olamaz')
  return keccak256(encodeAbiParameters(
    [{ type: 'address' }, { type: 'bytes32' }],
    [getAddress(supplier), keccak256(stringToHex(id))]
  ))
}
