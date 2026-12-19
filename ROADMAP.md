# TrustInvoice — Uygulama ve MVP Yol Haritası

## Hackathon Kısıtları (Monad Blitz Kayseri)
* **Teslimat Kapanışı (Submission Freeze):** **16:30** (`blitz.devnads.com`) — `Submission order = demo order`.
* **Demo Formatı:** Canlı 3 dakikalık sunum değil, **maksimum 90 saniyelik ekran kaydı videosu** (projeyle birlikte yüklenir).
* **Puanlama Odağı:** Execution (**%24**), On-chain necessity / Monad fit (**%20**), Community vote (**%20**), Problem & promise (**%16**), Originality (**%12**), Presentation (**%8**).
* **Bilinçli Feragat:** Cilalı pitch deck, aşırı UI/UX süslemesi ve geniş özellik listesi için vakit harcanmaz; **çalışan Monad Testnet demosu** önceliktir.

---

## Kapsam Sınırları
### MVP İçinde (Zorunlu — %100 Zincir Üstünde Çalışan)
* Kanonik `keccak256` parmak izi ile mükerrer fatura engelleyen `InvoiceNFT`
* Snapshot tabanlı 30 günlük TWAB girişi + kademeli kredi limiti (**%2 / %8 / %20**) ve temerrüt kara listesi sunan `ReputationRegistry` *(dürüst beyan: TWAB MVP’de admin/oracle snapshot’ı ile beslenir)*
* Canlı ters açık artırma, anlık USDC iadesi, atomik fonlama ve **yapılandırılabilir `gracePeriod`** (mainnet `7 days`, testnet demo `30 seconds`) içeren `FactoringMarket`
* Monad optimizasyonları: **MIP-8 storage packing**, **`Ownable2Step`** (PQ anahtar rotasyonuna hazır, `ecrecover` sabitlenmez), **`eth_sendRawTransactionSync`** (~0.6s gerçek ms ölçümü)
* Monad Testnet üzerinde çalışan `MockUSDC` + hızlı rol geçişli 3 panelli Next.js demo arayüzü

### MVP Dışında (V2'ye Ertelendi — Açıkça Beyan Edilir)
* Zincir üstü otomatik Safe Guard modülü ve ZK/otomatik TWAB hazine ispatı
* Gerçek banka / GİB / Peppol API bağlantısı
* Parçalı (fractional) çoklu yatırımcı havuzları ve ikincil piyasa borsası

---

## Faz Bazlı Çalışma Planı

### Faz 1: Çekirdek Akıllı Sözleşmeler ve Testler
- [ ] Foundry / Monad Foundry projesini kur, OpenZeppelin v5 bağımlılıklarını ekle.
- [ ] `ReputationRegistry.sol`, `InvoiceNFT.sol`, `FactoringMarket.sol` ve `MockUSDC.sol` sözleşmelerini tamamla:
  - [ ] `Invoice` ve `BuyerProfile` struct’larında **MIP-8 storage packing** (`uint128`, `uint64`, `uint8`, `address`).
  - [ ] Admin rollerinde **`Ownable2Step`** (`ecrecover` hard-code yok).
  - [ ] `FactoringMarket` constructor’ında yapılandırılabilir **`gracePeriod`** (`7 days` varsayılan, demo için `30 seconds`).
- [ ] Kritik test senaryolarını yaz ve geçir:
  - [ ] Aynı kanonik parmak iziyle ikinci fatura basımının reddedilmesi.
  - [ ] Alıcı onayı olmadan faturanın listelenememesi.
  - [ ] Kredi limiti aşımında listelemenin ve eşzamanlı açık artırmada `finalizeAuction` işleminin güvenli iptali.
  - [ ] Ters açık artırmada önceki teklif sahibine anlık USDC iadesi.
  - [ ] Zamanında ödeme sonrası `settledCount`, `uniqueSuppliers` ve kredi limitinin artması.
  - [ ] Aynı tedarikçiyle tekrar işlemde `uniqueSuppliers` sayısının artmaması (wash factoring testi).
  - [ ] Hem `7 days` (mainnet) hem `30 seconds` (testnet demo) `gracePeriod` değerleriyle `reportDefault` çağrısı ve alıcı limitinin sıfırlanması.
- [ ] **Gate 1 Uyumu:** Her modül ve test grubu tamamlandığında küçük, atomik commit’ler at.

### Faz 2: Monad Testnet Dağıtımı ve Veri Hazırlığı
- [ ] `blitz.devnads.com` faucet’inden test MON al; dağıtıcı ve demo cüzdanlarını fonla.
- [ ] `script/Deploy.s.sol` dosyasını yaz (`gracePeriod = 30 seconds` demo parametresiyle `ReputationRegistry` -> `InvoiceNFT` -> `FactoringMarket` -> `setMarket`).
- [ ] Monad Testnet’e dağıt ve kontrat adreslerini Explorer’da doğrula (**Gate 2**).
- [ ] Demo için 1 onaylı DAO alıcı profili (`250.000 USDC` snapshot TWAB), 2 tedarikçi, 2 finansör cüzdanına test USDC + MON dağıt ve temerrüt gösterimi için kısa vadeli (`dueDate = block.timestamp + 60`) test faturası hazırla.
- [ ] Adresleri ve ABI dosyalarını `deployments/monad-testnet.json` altına aktar.

### Faz 3: Frontend (Next.js + Viem `2.40+` / Wagmi)
- [ ] Viem `2.40+` native Monad Testnet ağ yapılandırmasını ve hızlı rol/cüzdan geçişini kur.
- [ ] **`eth_sendRawTransactionSync`** entegrasyonuyla senkron receipt al; her işlemde gerçek ölçülen Monad kesinlik süresini (`ms`) ve Explorer linkini göster.
- [ ] **Tedarikçi Paneli:** Fatura formu (otomatik kanonik `keccak256` parmak izi), NFT basımı, net **Mükerrer Fatura Reddi** göstergesi, açık artırma başlatma ve sonlandırma.
- [ ] **Alıcı DAO Paneli:** Bekleyen fatura onay ekranı, güncel kredi limiti / seviye göstergesi, tek tıkla vade ödemesi (`settleInvoice`).
- [ ] **Finansör Paneli:** Canlı yüksek frekanslı ters açık artırma yarışı (anlık iade geri bildirimi), alıcı hazine & itibar kartı (`snapshot TWAB` etiketiyle), teklif verme ve temerrüt bildirimi (`reportDefault`).

### Faz 4: 90 Saniyelik Demo Videosu ve Teslimat (Freeze: 16:30)
- [ ] **90 saniyelik ekran kaydı videosunu** tek net akışta çek (canlı 3 dk sunum ve pitch deck yok):
  * **0–15 sn (Kanca — Topluluk & Jüri Dikkat Anı):** Tedarikçi fatura basar, aynı faturayı ikinci kez basmayı dener ve **Monad ~0.6s’de anında reddeder**.
  * **15–55 sn (Ana Akış):** Alıcı DAO onaylar (`Verified`) → Finansör 1 ve Finansör 2 canlı ters açık artırmada peş peşe teklif verir (anlık USDC iadesi) → Atomik fonlama (`Financed`) → Vade ödemesi (`Settled`) ve kredi skoru artışı.
  * **55–80 sn (Canlı Temerrüt):** Kısa vadeli (`gracePeriod = 30s`) ikinci test faturasında `reportDefault` tetiklenir ve alıcı kara listeye alınır (limit sıfırlanır).
  * **80–90 sn (Doğrulama & Dürüst Kapanış):** Monad Testnet Explorer’da deploy edilen kontrat adresi gösterilir; MVP’de snapshot TWAB kullanıldığı, otomatik Safe/ZK ispatının V2 olduğu açıkça belirtilir.
- [ ] **16:30’dan önce** `blitz.devnads.com` üzerinden repo linki, Monad Testnet kontrat adresleri ve 90 sn video ile teslimatı tamamla.

## Tamamlanma Kriteri (Definition of Done)
* **Gate 1:** Commit geçmişi etkinlik süresince parça parça ve temiz atılmış işleri yansıtır.
* **Gate 2:** Sözleşmeler Monad Testnet’te deploy edilmiş, adresler videoda ve teslimatta görünürdür.
* **Gate 3:** Ana iddiaların tamamı zincir üstünde gerçekten çalışır; V2 kapsamındaki kısımlar (otomatik TWAB/Safe kanıtı) dürüstçe beyan edilmiştir.
* `forge test` tüm birim, MIP-8 packing, eşzamanlı limit ve `gracePeriod` (`7 days` / `30 seconds`) testlerinden %100 geçer.
* Hiçbir hassas fatura içeriği veya özel anahtar repo ya da zincir üstünde yer almaz.
