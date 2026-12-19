# AGENT.md — TrustInvoice Geliştirme Kuralları

Bu dosya, **TrustInvoice** reposunda çalışan yapay zeka kodlama ajanları için bağlayıcı mimari, güvenlik ve kodlama standartlarını tanımlar.

> **Zorunlu Referans:** Bu repoda çalışan tüm ekip üyelerinin (Emir, Orkun, Kerem, İso) yapay zeka ajanları, herhangi bir kod veya tasarım üretmeden önce [MONAD_BLITZ_RULES.md](./MONAD_BLITZ_RULES.md) dosyasını okumalı ve tüm eleme kapılarına (Gate 1–3), 16:30 teslim dondurmasına, ≤90 sn demo sınırına ve teknik Monad kurallarına **mutlaka** sadık kalmalıdır.

## 1. Proje Bağlamı ve Teknoloji Yığını
* **Protokol:** Monad üzerinde kripto-yerel B2B fatura faktoring, kanonik mükerrerlik engelleme, canlı ters açık artırma ve zincir üstü kredi limiti/temerrüt protokolü.
* **Akıllı Sözleşmeler:** Solidity `^0.8.24`, Foundry / Monad Foundry (`forge`, `cast`), OpenZeppelin v5 (`ERC721`, `Ownable2Step`, `SafeERC20`, `ReentrancyGuard`).
* **Frontend:** Next.js (App Router), TypeScript (strict), Tailwind CSS, **Viem `2.40+`** (native Monad Testnet desteği), Wagmi.
* **Hedef Ağ:** Monad (100% EVM uyumlu, ~300 ms blok, ~600 ms deterministik kesinlik, MIP-8 ve `eth_sendRawTransactionSync`).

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
        │   ├── layout/            # Navbar, ağ rozeti, rol sekmeleri, faucet çubuğu
        │   ├── ui/                # Kartlar, rozetler, mükerrer ret banner'ı, ms toast
        │   └── panels/            # Tedarikçi, Alıcı DAO, Finansör rol panelleri
        ├── hooks/
        └── lib/
            ├── chains.ts          # Viem 2.40+ native Monad chain tanımı
            ├── fingerprint.ts     # Kanonik fatura keccak256 üretici
            └── contracts.ts       # deployments/monad-testnet.json okuma
```

## 3. Akıllı Sözleşme Mimari ve Güvenlik Standartları
* **MIP-8 Storage Packing:** `Invoice` ve `BuyerProfile` struct alanlarını bitişik slotlara sıkıştırın (`uint128`, `uint64`, `uint8`, `address`). Böylece Monad MIP-8 kapsamında aynı disk sayfasındaki alan okumalarında gas maliyeti düşer.
* **Post-Quantum Hazırlığı:** Yetkilendirme için `ecrecover` sabitlemeyin (hard-code etmeyin). Yönetici rollerini anahtar rotasyonu ve güvenli devir destekleyen **`Ownable2Step`** ile yönetin.
* **Yapılandırılabilir `gracePeriod`:** `FactoringMarket` constructor’ı `gracePeriod` parametresi almalı:
  * Mainnet varsayılanı: `7 days`
  * Monad Testnet demo dağıtımı: `30 seconds` (canlı demoda temerrüt + kara listeyi gerçekten çalıştırmak için).
* **Kredi Limiti ve Eşzamanlılık Koruması:** Kredi limiti kontrolünü hem `listInvoice` hem de `finalizeAuction` içinde uygulayın (eşzamanlı açık artırmalarda limit aşımını önler).
* **Fon Güvenliği:** Checks-Effects-Interactions (CEI) deseni, `ReentrancyGuard` ve `SafeERC20` zorunludur. Ters açık artırmada daha düşük iskonto teklifi geldiğinde önceki teklif sahibine USDC anlık iade edilir.
* **Kanonik Parmak İzi Uyumu:** `InvoiceNFT.sol` ve `frontend/src/lib/fingerprint.ts` birebir aynı kanonik `keccak256` kodlamasını üretmelidir. Hassas fatura içerikleri veya özel anahtarlar **asla** zincir üstüne ya da repoya yazılmaz.

## 4. Monad Performans ve Frontend Standartları
* **Senkron Kesinlik (`eth_sendRawTransactionSync`):** Klasik async polling yerine `eth_sendRawTransactionSync` kullanarak tek adımda receipt alın; arayüzde gerçek ölçülen onay süresini (`ms`) ve Monad Testnet Explorer işlem bağlantısını gösterin.
* **Viem `2.40+` Native Desteği:** `chains.ts` içinde güncel Viem’in yerleşik Monad Testnet tanımını kullanın.
* **Tek Gerçek Kaynak (Single Source of Truth):** Frontend yalnızca `deployments/monad-testnet.json` dosyasındaki güncel kontrat adreslerini ve ABI’leri tüketir.
* **90 Saniyelik Demo Odaklı UX:** Gereksiz görsel cilalama yerine hızlı rol/cüzdan geçişi, anlık mükerrer fatura reddi uyarısı ve yüksek frekanslı canlı ters açık artırma yarış ekranına odaklanın.

## 5. Monad Blitz Teslimat ve Gate Kuralları
* **Gate 1 — Built at the Event:** Son dakikada tek büyük commit yerine her modül/faz tamamlandığında küçük, anlamlı atomik commit’ler atın.
* **Gate 2 — Deployed on Monad:** Tüm sözleşmeler Monad Testnet’te deploy edilmiş olmalı ve videoda çalışan adresler/işlemler gösterilmelidir.
* **Gate 3 — Honest Pitch:** Ana iddia yalnızca zincir üstünde %100 çalışan mekanizmalara dayanır (kanonik mükerrer fatura reddi, gerçek zamanlı ters açık artırma, kademeli kredi limiti ve temerrüt kara listesi). 30 günlük TWAB verisinin MVP’de **yönetici/oracle snapshot’ı** olarak beslendiği, tam zincir üstü otomatik Safe/ZK TWAB ispatının V2 kapsamına bırakıldığı açıkça belirtilir.
