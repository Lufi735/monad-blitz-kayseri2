# TrustInvoice — Ekip ve Sorumluluk Dağılımı

## Proje Özeti
**TrustInvoice**, Monad ağı üzerinde çalışan kripto-yerel bir B2B fatura faktoring ve likidite protokolüdür. Kanonik fatura parmak izi ile mükerrer finansmanı engeller, doğrulanmış DAO/Safe hazineleri üzerinden zincir üstü kredi itibarı oluşturur ve ters açık artırma ile anlık USDC likiditesi sağlar.

## Ekip ve Sorumluluklar

| İsim | Rol | Ana Çıktılar |
|---|---|---|
| **Emir** | **Smart Contract & Protokol Mimarisi** | `ReputationRegistry.sol`, `InvoiceNFT.sol`, `FactoringMarket.sol`, `MockUSDC.sol`, Monad Testnet dağıtım scripti (`Deploy.s.sol`) |
| **Orkun** | **Web3 Entegrasyon & Test/Güvenlik** | Foundry birim/saldırı testleri (`TrustInvoice.t.sol`), kanonik `fingerprint.ts` modülü, Wagmi/Viem hook'ları, `deployments/monad-testnet.json` senkronizasyonu |
| **Kerem** | **Frontend & Arayüz (UI/UX)** | Next.js (App Router) uygulaması, Tedarikçi / Alıcı DAO / Finansör rol panelleri, canlı ters açık artırma ekranı, anlık Monad işlem durumu bildirimleri |
| **İso** | **Ürün, Demo Verisi & Sunum (Pitch)** | Test cüzdanları ve 30 günlük TWAB demo verilerinin hazırlanması, uçtan uca akış testleri (QA), pitch deck, 3 dakikalık canlı demo yönetimi |

## İş Birliği ve Git Akışı
* **Ana dallar:** `main` (yalnızca çalışan demo), `dev` (entegrasyon dalı).
* **Kişi / özellik dalları:**
  * `feat/contracts-core` (Emir)
  * `feat/tests-web3-hooks` (Orkun)
  * `feat/ui-dashboards` (Kerem)
  * `feat/demo-docs-pitch` (İso)
* **Tek gerçek kaynak (Single Source of Truth):** Emir sözleşmeleri dağıttığında güncel ABI ve kontrat adresleri `deployments/monad-testnet.json` dosyasına yazılır; Orkun ve Kerem frontend tarafında yalnızca bu dosyayı tüketir.
* **İmza kilidi kuralı:** Akıllı sözleşme fonksiyon imzaları değişmeden önce `dev` üzerinde ekibe haber verilir; arayüzü kıran habersiz değişiklik yapılmaz.

## Demo Günü Görev Dağılımı
* **Problem, AKM Farkı ve Ürün Konumlandırması:** **İso** — Sınır ötesi mükerrer finansman sorunu, kripto-yerel model ve iş değeri.
* **Canlı İşlem Demosu:** **Kerem** — Arayüz üzerinden fatura basımı, mükerrer fatura reddi, alıcı onayı, açık artırma ve vade ödemesi akışı.
* **Teknik Mimari ve Neden Monad?:** **Emir** — 3 sözleşmeli mimari, 600 ms kesinlik avantajı, gas limit optimizasyonu ve eşzamanlı limit koruması.
* **Güvenlik, İtibar Motoru ve Jüri Soru-Cevap:** **Orkun** — Kanonik parmak izi, wash factoring engeli, TWAB hazine kanıtı ve temerrüt kara listesi.
