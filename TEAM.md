# TrustInvoice — Ekip ve Teknik Sorumluluk Dağılımı

## Proje Özeti
**TrustInvoice**, Monad ağı üzerinde çalışan kripto-yerel bir B2B fatura faktoring ve likidite protokolüdür. Kanonik `keccak256` fatura parmak izi ile mükerrer finansmanı engeller, Monad’ın **~0.6s kesinliği** ve **`eth_sendRawTransactionSync`** desteğiyle anlık canlı ters açık artırma yürütür ve zincir üstü kredi limiti / temerrüt kara listesi uygular.

> **Dürüst Kapsam Beyanı (Gate 3):** MVP’de kredi itibarına girdi olan 30 günlük TWAB hazine değeri **yönetici/oracle snapshot’ı** olarak beslenir; tam zincir üstü otomatik DAO/Safe TWAB ve ZK ispatı V2’ye bırakılmıştır.

## Ekip ve Teknik Sorumluluklar

| İsim | Rol | Sorumlu Klasörler | Kodlama, Tasarım ve Site Çıktıları |
|---|---|---|---|
| **Emir** | **Smart Contract & Protokol Mimarisi** | `contracts/src/`, `contracts/script/`, `deployments/` | `ReputationRegistry.sol`, `InvoiceNFT.sol`, `FactoringMarket.sol`, `MockUSDC.sol` (**MIP-8 storage packing**, **`Ownable2Step`**, yapılandırılabilir **`gracePeriod`**: mainnet `7 days` / testnet demo `30 seconds`), `Deploy.s.sol`, Monad Testnet dağıtımı + seed verisi (`250.000 USDC` snapshot TWAB DAO profili, demo USDC mintleri), Explorer doğrulaması ve `deployments/monad-testnet.json` çıktısı |
| **Orkun** | **Test, Güvenlik & Web3 Veri Katmanı** | `contracts/test/`, `frontend/src/lib/`, `frontend/src/hooks/` | Foundry birim/saldırı/kenar durum testleri (`TrustInvoice.t.sol` — mükerrer parmak izi, yetkisiz listeleme, eşzamanlı `finalizeAuction` limit koruması, anlık teklif iadesi, wash factoring, `7 days` & `30 seconds` `gracePeriod`), kanonik `fingerprint.ts`, `chains.ts` (**Viem `2.40+`** native Monad Testnet + Wagmi ayarı), `contracts.ts` (`deployments/monad-testnet.json` tipli okuyucu), tüm read/write hook’ları ve **`eth_sendRawTransactionSync`** sarmalayıcısı (gerçek `ms` ölçümü + Explorer linki) |
| **Kerem** | **Frontend Sayfa Mimarisi & Rol Panelleri** | `frontend/src/app/providers.tsx`, `frontend/src/app/**/page.tsx`, `frontend/src/components/panels/` | Next.js App Router sayfa kurulumu, cüzdan bağlantısı ve hızlı rol geçişi; Orkun’un hook’larını ve İso’nun UI bileşenlerini kullanarak 3 etkileşimli rol panelinin iş mantığı: **Tedarikçi Paneli** (fatura formu + `fingerprint.ts`, NFT basımı, mükerrer ret akışı, açık artırma başlatma/sonlandırma), **Alıcı DAO Paneli** (bekleyen fatura onayı, canlı kredi limiti/seviye durumu, tek tıkla `settleInvoice`), **Finansör Paneli** (canlı yüksek frekanslı ters açık artırma teklif verme + anlık iade durumu, alıcı itibar görünümü, `reportDefault`) |
| **İso** | **UI/UX Tasarım Sistemi, Görsel Bileşenler & Site Yayını/QA** | `frontend/src/app/layout.tsx`, `frontend/src/app/globals.css`, `frontend/src/components/layout/`, `frontend/src/components/ui/` | Tasarım sistemi, tipografi, renk paleti, Tailwind teması, responsive layout kabuğu (navbar, cüzdan/ağ rozeti, hero/rol sekmeleri, testnet faucet/cüzdan yardımcı çubuğu); tekrar kullanılabilir görsel bileşenler (durum rozetleri, belirgin **Mükerrer Fatura Reddi** uyarı banner’ı, Alıcı DAO kredi limiti/TWAB ilerleme kartı, canlı ters açık artırma teklif kartları, gerçek `ms` Monad kesinlik ve Explorer toast bildirimleri); üretim derlemesi (`next build`), site yayını (ör. Vercel) ve uçtan uca tarayıcı QA (0 konsol hatası, responsive kontrol) |

## Klasör Sahipliği ve Entegrasyon Akışı
Çakışmaları önlemek için her üye yalnızca kendi klasörlerinde geliştirme yapar ve entegrasyon şu sırayla akar:

1. **Emir** sözleşmeleri yazar, `Deploy.s.sol` ile Monad Testnet’e dağıtır ve güncel adres + ABI’leri `deployments/monad-testnet.json` dosyasına yazar.
2. **Orkun** ve **İso** paralel çalışır:
   * **Orkun:** `TrustInvoice.t.sol` testlerini geçirir, `lib/` + `hooks/` katmanını `deployments/monad-testnet.json` üzerine kurar.
   * **İso:** Tasarım sistemini, `layout/` kabuğunu ve `ui/` bileşenlerini hazırlar.
3. **Kerem**, Orkun’un hook’larını ve İso’nun `ui/`/`layout/` bileşenlerini `components/panels/` ve sayfalarda birleştirir.
4. **İso**, tüm site için `next build`, canlı yayın ve uçtan uca tarayıcı QA kontrollerini tamamlar; bulunan UI/akış hatalarını ilgili sahibiyle kapatır.

## Ortak Kodlama ve Git Kuralları
* **Atomik Commit (Gate 1):** Son dakikada tek büyük commit yerine her çalışan parça tamamlandığında `main` dalına (veya kısa ömürlü PR üzerinden) küçük, anlamlı commit’ler atılır.
* **Tek Gerçek Kaynak (Single Source of Truth):** Frontend yalnızca `deployments/monad-testnet.json` dosyasını tüketir; adres veya ABI kod içine sabitlenmez.
* **İmza Kilidi Kuralı:** Akıllı sözleşme fonksiyon imzaları değişmeden önce ekibe haber verilir; arayüzü kıran habersiz değişiklik yapılmaz.
* **Doğrulama Standartı:**
  * `contracts/` değişiklikleri için `forge test`
  * `frontend/` değişiklikleri için strict TypeScript (`tsc --noEmit`) ve `next build`
* **Güvenlik:** `.env`, özel anahtar veya hassas fatura içeriği asla repoya ya da zincir üstüne yazılmaz.
