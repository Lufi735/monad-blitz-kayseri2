# TrustInvoice — Ekip ve Sorumluluk Dağılımı

## Proje Özeti
**TrustInvoice**, Monad ağı üzerinde çalışan kripto-yerel bir B2B fatura faktoring ve likidite protokolüdür. Kanonik `keccak256` fatura parmak izi ile mükerrer finansmanı engeller, Monad’ın **~0.6s kesinliği** ve **`eth_sendRawTransactionSync`** desteğiyle anlık canlı ters açık artırma yürütür ve zincir üstü kredi limiti / temerrüt kara listesi uygular.

> **Dürüst Kapsam Beyanı (Gate 3):** MVP’de kredi itibarına girdi olan 30 günlük TWAB hazine değeri **yönetici/oracle snapshot’ı** olarak beslenir; tam zincir üstü otomatik DAO/Safe TWAB ve ZK ispatı V2’ye bırakılmıştır.

## Ekip ve Sorumluluklar

| İsim | Rol | Ana Çıktılar |
|---|---|---|
| **Emir** | **Smart Contract & Protokol Mimarisi** | `ReputationRegistry.sol`, `InvoiceNFT.sol`, `FactoringMarket.sol`, `MockUSDC.sol` (**MIP-8 storage packing**, **`Ownable2Step`**, yapılandırılabilir **`gracePeriod`**, mainnet `7 days` / testnet demo `30 seconds`), `Deploy.s.sol` ve Monad Testnet doğrulaması |
| **Orkun** | **Web3 Entegrasyon & Test/Güvenlik** | Foundry testleri (`TrustInvoice.t.sol` — `7 days` & `30 seconds` dahil), kanonik `fingerprint.ts`, **Viem `2.40+`** + **`eth_sendRawTransactionSync`** hook’ları, `deployments/monad-testnet.json` senkronizasyonu |
| **Kerem** | **Frontend & Demo Arayüzü (UI/UX)** | Next.js (App Router) hızlı/işlevsel 3 rol paneli (gereksiz cila yok), canlı yüksek frekanslı ters açık artırma yarışı, anlık mükerrer fatura reddi ekranı, gerçek `ms` Monad kesinlik bildirimleri |
| **İso** | **Ürün, Testnet Verisi, QA & 90 sn Video** | `blitz.devnads.com` testnet MON faucet ve **16:30 öncesi teslimat**, demo cüzdanları & snapshot TWAB verisi (`250.000 USDC`), uçtan uca QA, **Gate 1–2–3 kontrolü**, **90 saniyelik ekran kaydı videosu** (pitch deck yapılmaz) |

## İş Birliği ve Hızlı Sprint Akışı (Freeze: 16:30)
2 saat 40 dakikalık sprintte merge çakışmalarını önlemek için 4 uzun ömürlü branch yerine **net klasör sahipliği + sık atomik commit** uygulanır:
* **Klasör Sahipliği:**
  * `contracts/` ve `deployments/monad-testnet.json` → **Emir**
  * `contracts/test/`, `frontend/src/lib/` ve `frontend/src/hooks/` → **Orkun**
  * `frontend/src/app/` ve `frontend/src/components/` → **Kerem**
  * Dokümantasyon, demo verisi, QA ve 90 sn video → **İso**
* **Atomik Commit (Gate 1):** Son dakikada tek büyük commit yerine her çalışan parça tamamlandığında doğrudan `main` (veya kısa ömürlü PR) üzerinden anlamlı commit’ler atılır.
* **Tek gerçek kaynak (Single Source of Truth):** Emir sözleşmeleri dağıttığında güncel ABI ve kontrat adresleri `deployments/monad-testnet.json` dosyasına yazılır; Orkun ve Kerem frontend tarafında yalnızca bu dosyayı tüketir.
* **İmza kilidi kuralı:** Akıllı sözleşme fonksiyon imzaları değişmeden önce ekibe haber verilir; arayüzü kıran habersiz değişiklik yapılmaz.

## 90 Saniyelik Video ve Teslimat Görev Dağılımı (Freeze: 16:30)
* **Video Kaydı, Akış & Teslimat (`blitz.devnads.com`):** **İso** — 0–15 sn vurucu mükerrer ret + canlı açık artırma kancası, dürüst MVP/V2 kapanışı, 16:30 öncesi gönderim.
* **Demo Arayüz Akışı:** **Kerem** — Hızlı rol geçişiyle fatura basımı, mükerrer ret, alıcı onayı, canlı ters açık artırma, vade ödemesi ve `gracePeriod = 30s` temerrüt akışının tek çekimde hatasız akması.
* **Teknik Kanıt & Neden Monad?:** **Emir** — Explorer’da doğrulanmış Monad Testnet kontratları, MIP-8 storage packing, `Ownable2Step`, eşzamanlı limit koruması ve `eth_sendRawTransactionSync` (~0.6s kesinlik).
* **Güvenlik, Gate Kontrolü & Jüri Soru-Cevap:** **Orkun** — Kanonik parmak izi, wash factoring engeli, `gracePeriod` ve kara liste testleri, anlık USDC iadesi.
