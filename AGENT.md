# AGENT.md — TrustInvoice Geliştirme Kuralları

Bu dosya, **TrustInvoice** reposunda çalışan yapay zeka kodlama ajanları için bağlayıcı mimari, güvenlik ve kodlama standartlarını tanımlar.

## 1. Proje Bağlamı ve Teknoloji Yığını
* **Protokol:** Monad üzerinde kripto-yerel B2B fatura faktoring, kanonik mükerrerlik engelleme ve zincir üstü kredi itibarı protokolü.
* **Akıllı Sözleşmeler:** Solidity `^0.8.24`, Foundry (`forge`, `cast`), OpenZeppelin v5 (`ERC721`, `Ownable`, `SafeERC20`, `ReentrancyGuard`).
* **Frontend:** Next.js (App Router), TypeScript (strict), Tailwind CSS, Viem, Wagmi.
* **Hedef Ağ:** Monad (100% EVM uyumlu, ~300 ms blok, ~600 ms deterministik kesinlik).

## 2. Dizin Yapısı
```text
.
├── contracts/
│   ├── src/
│   │   ├── ReputationRegistry.sol
│   │   ├── InvoiceNFT.sol
│   │   ├── FactoringMarket.sol
│   │   └── mocks/MockUSDC.sol
│   ├── script/Deploy.s.sol
│   └── test/TrustInvoice.t.sol
├── deployments/
│   └── monad-testnet.json
└── frontend/
    └── src/
        ├── app/
        ├── components/
        ├── hooks/
        └── lib/
            ├── chains.ts          # Monad chain tanımı
            ├── fingerprint.ts     # Kanonik fatura keccak256 üretici
            └── contracts.ts       # ABI ve adres okuma
```
