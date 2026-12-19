import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, "..", "..");
const outDir = resolve(rootDir, "contracts", "out");
const deploymentPath = resolve(rootDir, "deployments", "monad-testnet.json");

const CONTRACTS = [
  { name: "MockUSDC", file: "MockUSDC.sol/MockUSDC.json" },
  { name: "ReputationRegistry", file: "ReputationRegistry.sol/ReputationRegistry.json" },
  { name: "InvoiceNFT", file: "InvoiceNFT.sol/InvoiceNFT.json" },
  { name: "FactoringMarket", file: "FactoringMarket.sol/FactoringMarket.json" },
];

let existing = {};
if (existsSync(deploymentPath)) {
  try {
    existing = JSON.parse(readFileSync(deploymentPath, "utf8"));
  } catch {
    existing = {};
  }
}

const existingAddresses =
  existing.addresses && typeof existing.addresses === "object" ? existing.addresses : {};

const addresses = {
  MockUSDC: existingAddresses.MockUSDC ?? null,
  ReputationRegistry: existingAddresses.ReputationRegistry ?? null,
  InvoiceNFT: existingAddresses.InvoiceNFT ?? null,
  FactoringMarket: existingAddresses.FactoringMarket ?? null,
};

const abis = {};
for (const contract of CONTRACTS) {
  const artifactPath = resolve(outDir, contract.file);
  if (!existsSync(artifactPath)) {
    throw new Error(`Missing Foundry artifact: ${artifactPath}. Run forge build first.`);
  }
  const artifact = JSON.parse(readFileSync(artifactPath, "utf8"));
  abis[contract.name] = artifact.abi;
}

const output = {
  chainId: existing.chainId ?? 10143,
  network: existing.network ?? "monad-testnet",
  rpcUrl: existing.rpcUrl ?? "https://testnet-rpc.monad.xyz",
  explorerUrl: existing.explorerUrl ?? "https://testnet.monadvision.com",
  gracePeriodSeconds: existing.gracePeriodSeconds ?? 30,
  twabIsSnapshotMVP: true,
  deployedAt: existing.deployedAt ?? null,
  addresses,
  abis,
};

mkdirSync(dirname(deploymentPath), { recursive: true });
writeFileSync(deploymentPath, JSON.stringify(output, null, 2) + "\n", "utf8");
console.log(`Exported ${CONTRACTS.length} ABIs to ${deploymentPath}`);
