import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { parseDeployment } from './contracts'

export async function loadDeployment() {
  const file = resolve(process.cwd(), '../deployments/monad-testnet.json')
  return parseDeployment(JSON.parse(await readFile(file, 'utf8')))
}
