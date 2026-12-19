# TrustInvoice

**Crypto-native B2B invoice factoring, canonical duplicate-financing prevention, and on-chain credit reputation on Monad.**

Built during **Monad Blitz Kayseri (19 Dec 2026)**.

---

## Problem & Solution
Traditional cross-border B2B invoice factoring suffers from **double financing** (pledging the same invoice to multiple lenders), slow settlement cycles, and opaque buyer credit limits.

**TrustInvoice** solves this directly on-chain:
1. **Canonical Duplicate Rejection (`InvoiceNFT`):** Enforces uniqueness using a deterministic `keccak256` fingerprint so no invoice can be minted or financed twice:
   ```solidity
   keccak256(abi.encode(supplier, buyer, keccak256(bytes(normalizedInvoiceNumber)), faceValue, dueDate))
   ```
2. **Tiered On-Chain Credit Limits & Anti-Wash Guard (`ReputationRegistry`):** Tracks buyer credit exposure against verified treasury `twabSnapshotUSDC` across tiers:
   - **Tier 0 (`0%`):** Unverified, zero TWAB, or blacklisted after default
   - **Tier 1 (`2%`):** Verified DAO baseline
   - **Tier 2 (`8%`):** `settledCount >= 1 && uniqueSuppliers >= 1`
   - **Tier 3 (`20%`):** `settledCount >= 3 && uniqueSuppliers >= 2`
   - Repeat settlements with the same supplier increment `settledCount` but **do not** increment `uniqueSuppliers` (anti-wash factoring).
3. **Real-Time Reverse Auction & Instant Refunds (`FactoringMarket`):** Financiers compete by bidding strictly lower discount rates (`bps`). Outbid escrowed USDC is **atomically refunded in the same transaction**. Credit limits are checked at both `listInvoice` and `finalizeAuction` to prevent concurrent over-exposure.
4. **Configurable Default Enforcement:** After `dueDate + gracePeriod`, calling `reportDefault` marks the invoice `Defaulted`, blacklists the buyer, and drops credit limit to `$0`.

---

## Live Monad Testnet Contracts (`chainId: 10143`)
Source of truth: [`deployments/monad-testnet.json`](./deployments/monad-testnet.json)

| Contract | Address | Explorer |
|---|---|---|
| **MockUSDC** | `0xFdFdD0796FD80e73A10e26a4928F4eB193992df5` | [View on MonadVision](https://testnet.monadvision.com/address/0xFdFdD0796FD80e73A10e26a4928F4eB193992df5) |
| **ReputationRegistry** | `0x09c2a5604eF77b99f28cD44d6659923C905D600D` | [View on MonadVision](https://testnet.monadvision.com/address/0x09c2a5604eF77b99f28cD44d6659923C905D600D) |
| **InvoiceNFT** | `0xA7589108e1F7849052f6a2AD8f7656AE636DDaB7` | [View on MonadVision](https://testnet.monadvision.com/address/0xA7589108e1F7849052f6a2AD8f7656AE636DDaB7) |
| **FactoringMarket** | `0xE745B6e076b74339FA9B63dD984B25E40F9Ad95a` | [View on MonadVision](https://testnet.monadvision.com/address/0xE745B6e076b74339FA9B63dD984B25E40F9Ad95a) |

- **RPC:** `https://testnet-rpc.monad.xyz`
- **Explorer:** `https://testnet.monadvision.com`
- **Demo `gracePeriod`:** `30 seconds` (mainnet default: `7 days`)

---

## Why Monad & On-Chain Necessity
- **~300 ms block time / ~600 ms deterministic finality:** Live reverse-auction bidding feels instant instead of waiting seconds per confirmation.
- **`eth_sendRawTransactionSync`:** Returns full transaction receipts synchronously for snappy UI finality feedback (measured in `ms`).
- **MIP-8 Storage Packing:** `Invoice` (3 contiguous 32-byte slots), `BuyerProfile` (2 slots), and `Auction` (2 slots) are packed for Monad disk-page read efficiency.
- **Post-Quantum Key-Rotation Readiness:** Uses `Ownable2Step` with zero hardcoded `ecrecover` auth logic.
- **Strict On-Chain Correctness:** Duplicate prevention, instant outbid refunds, concurrent credit-cap enforcement, and default blacklisting cannot be trusted to an off-chain server.

---

## Honest Scope Disclosure (Gate 3)
* **MVP (Live on Monad Testnet):**
  * `InvoiceNFT`, `ReputationRegistry`, `FactoringMarket`, and `MockUSDC` deployed and verified on Monad Testnet.
  * 30-day TWAB treasury values are supplied via **admin/oracle snapshot** (`twabIsSnapshotMVP: true`).
  * `gracePeriod` is set to `30 seconds` on the testnet deployment so live default & blacklisting can be demonstrated in real time (`7 days` on mainnet).
* **Deferred to V2:**
  * Automated on-chain DAO/Safe Guard TWAB & ZK treasury proofs.
  * Real bank / ERP / GİB / Peppol invoice feeds.
  * Fractional multi-lender liquidity pools and secondary invoice markets.

---

## Quickstart

### Smart Contracts (Foundry)
```bash
cd contracts
forge test -vvv
```

### Frontend (Next.js App Router + Viem 2.40+ + Wagmi)
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:3000`.

> **Workspace modes.** The app opens in Demo mode. Its records and actions are local simulations. The optional fingerprint lookup reads Monad Testnet. Live mode uses Wagmi and Viem hooks with the contract addresses and ABIs in `deployments/monad-testnet.json`. The read-only integration test checks the deployed contracts. It does not verify wallet writes or the full demo flow.

---

## Team
| Member | Role | Owned Scope |
|---|---|---|
| **Emir** | Smart Contracts & Protocol Architecture | `contracts/src/`, `contracts/script/`, `deployments/` |
| **Orkun** | Security, Tests & Web3 Data Layer | `contracts/test/`, `frontend/src/lib/`, `frontend/src/hooks/` |
| **Kerem** | Frontend App Architecture & Role Panels | `frontend/src/app/providers.tsx`, `frontend/src/app/**/page.tsx`, `frontend/src/components/panels/` |
| **İso** | Design System, UI Components & Deployment/QA | `frontend/src/app/layout.tsx`, `frontend/src/app/globals.css`, `frontend/src/components/layout/`, `frontend/src/components/ui/` |

See [`MONAD_BLITZ_RULES.md`](./MONAD_BLITZ_RULES.md), [`AGENT.md`](./AGENT.md), [`ROADMAP.md`](./ROADMAP.md), and [`TEAM.md`](./TEAM.md) for binding rules and architecture docs.
