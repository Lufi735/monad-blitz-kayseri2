# MONAD_BLITZ_RULES.md — Monad Blitz Kayseri 2026 Resmi ve Bağlayıcı Kurallar

> **TÜM EKİP YAPAY ZEKA AJANLARI İÇİN ZORUNLU (Emir, Orkun, Kerem, İso):**
> Bu dosya, resmi **Monad Blitz Kayseri (19 Dec 2026)** sunum PDF'inden birebir çıkarılmıştır.
> Bu repoda çalışan her yapay zeka kodlama ajanı, kod/tasarım/test/sunum üretmeden önce bu kurallara **mutlaka ve tavizsiz** sadık kalmalıdır.

---

## 1. Etkinlik, Portal ve Kesin Zaman Çizelgesi
* **Etkinlik:** Monad Blitz Kayseri — 19 Aralık 2026 (Monad Foundation, konuşmacı: `port` / `@port_dev`).
* **Tek Portal (Token · Teslimat · Oylama):** `blitz.devnads.com`
* **Submission Freeze (Kesin Kapanış):** **16:30**
* **Demo Sırası:** **Submission order = demo order** (erken teslim etmek daha erken sahneye/gösterime çıkmak demektir).
* **Ödüller:**
  * 1st Place: **1000 USD**
  * 2nd Place: **600 USD**
  * 3rd Place: **400 USD**

---

## 2. Demo Formatı ve Kurallar (Rules of Engagement)
1. **Build it here.** Tüm geliştirme etkinlik sırasında yapılır ve GitHub commit geçmişi bunu açıkça kanıtlar. Önceden yapılmış herhangi bir çalışma varsa açıkça beyan edilir. Standart kütüphaneler serbesttir.
2. **Deploy on Monad.** Her teslimatta **Monad Testnet** üzerinde kodu olan (deployed) gerçek bir **kontrat adresi** bulunmalıdır. Demo videosunda çalışırken gösterilmelidir.
3. **Share your repo.** Jüriler commit geçmişini kontrol ederek işin etkinlikte üretildiğini doğrular (son dakikada tek dev commit yerine küçük, anlamlı, atomik commit'ler atın).
4. **Record a 90-second demo.** Projenin gerçekten çalışırken ekran kaydı alınır ve teslimatla birlikte yüklenir. **Maksimum süre: 90 saniye.** ("The demo is the point." — 3 dakikalık canlı sunum veya slayt destesi yerine bu video esastır.)

---

## 3. Üç Zorunlu Eleme Kapısı (Pass the Gates)
> Jürilerin **yarısından fazlası (>%50)** herhangi bir kapıya "hayır" derse proje **sıralamaya alınmaz (unranked)**.

| # | Kapı | Zorunlu Kanıt |
|---|---|---|
| **01** | **Built at the event.** | Repo commit geçmişi çalışmayı gösterir; daha önceki her iş dürüstçe beyan edilir. |
| **02** | **Deployed on Monad.** | Monad Testnet'te kodu olan gerçek bir kontrat adresi vardır. |
| **03** | **Honest pitch.** | Ana iddia (headline claim) gerçekten çalışır. Bitmemiş kısımlar dürüstçe söylenir. |

---

## 4. Puanlama Formülü (%100 = %80 Jüri + %20 Topluluk)
* **Jüri (%80):** 5 alanın her biri 1–5 arası puanlanır (1 → 0, 5 → 100 ölçeğine dönüştürülür). Tüm jürilerin ortalaması alınır.
* **Topluluk Oyu (%20):** En çok oy alan proje tam puan (20) alır; diğerleri ona oranla ölçeklenir (yarısı kadar oy → 10 puan). Büyük oy farkı küçük jüri puanı farkını kapatabilir.
* **Eşitlik Bozma (Tiebreak):** Önce **Execution**, sonra **On-chain necessity / Monad fit**.
* **Sonuç Sonrası:** Her ekip puan kırılımını, sırasını ve anonim jüri yorumlarını görür.

| Kriter | Ağırlık | Jüri Ne Arar? |
|---|---:|---|
| **Execution** *(1. Tiebreaker)* | **24%** | Demoda gerçekte ne kadarının çalıştığı. |
| **On-chain necessity / Monad fit** *(2. Tiebreaker)* | **20%** | Projenin sadece ödeme rayı değil, doğruluk/hız için gerçekten zincire ve Monad'a ihtiyaç duyması. |
| **Community vote** | **20%** | İzleyicinin 90 saniyede anlayıp oy vereceği net, çarpıcı demo. |
| **Problem & promise** | **16%** | Net bir hedef kullanıcı ve bugünden sonra da yaşama nedeni. |
| **Originality** | **12%** | Alışıldık şablonlar yerine özgün fikir / mekanik. |
| **Presentation** | **8%** | Net demo ve neyin bitmediği konusunda açık sözlülük. |

---

## 5. Bugünün Odağı (Focus On vs. Worry Less About)
* **Odaklan:**
  * Özgün mekanikler ve benzersiz fikirler.
  * Monad'ın sınırlarını zorlamak.
  * Sorunları yeni yollarla çözmek.
* **Daha az endişelen:**
  * Mükemmel UI / UX cilası.
  * Uzun özellik listeleri.
  * Cilalı slayt desteleri (slide decks).

---

## 6. Monad Teknik Özellikleri ve Geliştirici Primitifleri (Resmi Slayt Verileri)

### Ağ Performansı (Monad vs Ethereum L1)
| Özellik | Monad | Ethereum L1 |
|---|---|---|
| Throughput | **500M gas / sec** | 5M gas / sec |
| Block time | **0.3 s** | 12 s |
| Finality | **0.6 s (600 ms)** | ~13 min |
| Sustained TPS | **10,000** | ~28 |
| Active validators | **200** | ~27,000 / block |

### Çekirdek Mimari
* **Asynchronous Execution:** Konsensüs yürütmeyi beklemez; her biri tam blok süresi kullanır.
* **Optimistic Parallel Execution:** İşlemler paralel çalışır; yalnızca çakışanlar yeniden yürütülür ve orijinal sırada commit edilir.
* **MonadDB:** Blockchain state için özel veritabanı.
* **MonadBFT:** Tek turda konsensüs, 600 ms kesinlik.
* **Raptorcast:** Bloklar parçalanıp ağa paralel yayılır.
* **JIT Compilation:** Kontrat bytecode'u native koda derlenip önbellekten çalışır.
* *Mevcut Solidity sözleşmeleri değiştirilmeden dağıtılabilir.*

### Geliştirici Primitifleri & Araçlar (Canlı / Mevcut)
* **128KB Kontrat Boyut Limiti:** Ethereum'un 5 katından fazla; proxy bölmeye gerek kalmadan daha karmaşık sözleşmeler.
* **`eth_sendRawTransactionSync`:** Tam transaction receipt'i senkron döndürür; async polling olmadan anlık UI (~0.6s).
* **MIP-8 (Mainnet'te Canlı):** Bitişik storage slotları disk sayfası paylaşır; komşu alanları paketleyerek (struct packing) okuma gas maliyeti düşürülür.
* **Viem `2.40+`:** Native Monad Testnet ve Mainnet desteği.
* **Monad Foundry:** `curl -L https://foundry.category.xyz | bash` (Monad precompile'ları, doğru trace decoding ve simülasyon gas hesabı).
* **Account Abstraction / Passkeys:** **`mera`** (ücretsiz passkey EVM hesabı, eklenti/seed phrase yok), Privy.
* **Agentic Payments (`x402`):** Monad'ın ücretsiz barındırdığı facilitator: `https://x402-facilitator.molandak.org` (`docs.monad.xyz/guides/x402-guide`).
* **Diğer Ekosistem Araçları (`docs.monad.xyz/tooling-and-infra`):**
  * Indexer'lar: Envio, Goldsky, Allium, Moralis
  * Bridge / Swap: Across, Chainlink CCIP, Wormhole, Trails
  * Oracle / RPC / Wallet: Chainlink, Pyth, RedStone, MetaMask
  * AI Coding Skills: `skills.devnads.com` *(ekosistem topluluğu kaynaklı, Monad Foundation tarafından denetlenmemiştir)*
  * Dokümantasyon: `developers.monad.xyz` · GitHub: `github.com/monad-developers`
  * X / Sosyal: `@monad`, `@monad_dev`, `@port_dev`
* **Canlı RWA / API:** xStocks, Monad API Hub (USDC ile istek başına ödeme).

### Post-Quantum Hazırlık — "Build for it today" (Henüz Canlı Olmayan Yol Haritası)
* Jan 2027 (Proposed): PQ signature precompile (MIP-24, SLH-DSA ~30K gas)
* Q1 2027 (Under review): Flexible Account Authentication (ML-DSA / SLH-DSA anahtar ekleme ve rotasyon)
* H1 2027 (Research): Quantum Cadence (~200 ms simülasyon kesinliği)
* **BUGÜN UYULACAK KURAL:** Yetkilendirme (auth) için **`ecrecover`'ı sabit kodlamayın (hard-code etmeyin)**. Admin rollerini **anahtar döndürebilen hesaplarda** (örn. `Ownable2Step`) tutun.

---

## 7. Ekip Üyeleri ve AI Ajanları İçin Zorunlu Uygunluk Kontrol Listesi
Klasör sahipliği detayları için [TEAM.md](./TEAM.md), mimari kurallar için [AGENT.md](./AGENT.md), faz planı için [ROADMAP.md](./ROADMAP.md) esastır.

* **Emir (`contracts/src/`, `contracts/script/`, `deployments/`):**
  * Gate 2 için sözleşmeleri erken Monad Testnet'e dağıt ve doğrula; adres + ABI'leri `deployments/monad-testnet.json`'a yaz.
  * MIP-8 uyumlu bitişik struct packing uygula.
  * Auth için `ecrecover` sabit kodlama; admin yetkisi için `Ownable2Step` kullan.
  * Zincir üstü gerekliliği (%20) net kanıtla: kanonik mükerrerlik reddi, TWAB limit kontrolü, anlık ters açık artırma iadesi, `gracePeriod` (`7 days` / demo `30 seconds`) sonrası temerrüt kara listesi.
* **Orkun (`contracts/test/`, `frontend/src/lib/`, `frontend/src/hooks/`):**
  * `forge test` ile tüm kritik ve kenar durum testlerini %100 geçir.
  * `chains.ts` içinde **Viem `2.40+`** native Monad Testnet tanımını kullan.
  * **`eth_sendRawTransactionSync`** sarmalayıcısıyla gerçek `ms` kesinlik ölçümü ve Explorer linki döndür.
  * `deployments/monad-testnet.json` dışına kontrat adresi/ABI sabitleme.
* **Kerem (`frontend/src/app/providers.tsx`, `frontend/src/app/**/page.tsx`, `frontend/src/components/panels/`):**
  * 90 saniyelik ekran kaydına uygun, hızlı rol geçişli ve anlık geri bildirimli 3 paneli çalışır halde kur.
  * Kozmetik ciladan önce gerçek çalışma (Execution %24) ve net mükerrer ret / ters açık artırma / temerrüt kanıtını öne çıkar.
  * Gate 3 gereği demo/simülasyon verisi veya `Snapshot TWAB (MVP)` gibi geçici bileşenleri arayüzde açıkça ve dürüstçe etiketle.
* **İso (`frontend/src/app/layout.tsx`, `frontend/src/app/globals.css`, `frontend/src/components/layout/`, `frontend/src/components/ui/`):**
  * Temiz, okunabilir UI bileşenleri ve sıfır konsol hatalı üretim derlemesi (`next build`) sağla.
  * 90 saniyelik ekran kaydı demosunda gerçek Monad Testnet kontrat adresini ve çalışan işlemleri göster.
  * **16:30** submission freeze'den önce `blitz.devnads.com` üzerinden teslimatı tamamla (erken teslim = erken demo sırası).
