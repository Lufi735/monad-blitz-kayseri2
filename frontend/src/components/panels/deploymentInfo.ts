// Single Source of Truth reader for Kerem's panels.
// Consumes deployments/monad-testnet.json directly (no hardcoded addresses).
import deploymentJson from '../../../../deployments/monad-testnet.json';

export interface MonadTestnetDeployment {
  chainId: number;
  network: string;
  rpcUrl: string;
  explorerUrl: string;
  gracePeriodSeconds: number;
  twabIsSnapshotMVP: boolean;
  addresses: {
    MockUSDC: string | null;
    ReputationRegistry: string | null;
    InvoiceNFT: string | null;
    FactoringMarket: string | null;
  };
}

export const MONAD_DEPLOYMENT: MonadTestnetDeployment = {
  chainId: deploymentJson.chainId,
  network: deploymentJson.network,
  rpcUrl: deploymentJson.rpcUrl,
  explorerUrl: deploymentJson.explorerUrl.replace(/\/$/, ''),
  gracePeriodSeconds: deploymentJson.gracePeriodSeconds,
  twabIsSnapshotMVP: deploymentJson.twabIsSnapshotMVP,
  addresses: deploymentJson.addresses,
};

export interface DeployedContractEntry {
  name: keyof MonadTestnetDeployment['addresses'];
  address: string;
  explorerUrl: string;
}

export const DEPLOYED_CONTRACTS: DeployedContractEntry[] = (
  Object.entries(MONAD_DEPLOYMENT.addresses) as Array<
    [keyof MonadTestnetDeployment['addresses'], string | null]
  >
)
  .filter((entry): entry is [keyof MonadTestnetDeployment['addresses'], string] =>
    Boolean(entry[1]),
  )
  .map(([name, address]) => ({
    name,
    address,
    explorerUrl: `${MONAD_DEPLOYMENT.explorerUrl}/address/${address}`,
  }));
