import deployment from '../../../deployments/monad-testnet.json'
import { parseDeployment } from './contracts'

export function loadDeployment() {
  return parseDeployment(deployment)
}
