# TrustInvoice — Uygulama ve MVP Yol Haritası

## Kapsam Sınırları
### MVP İçinde (Zorunlu)
* Kanonik parmak izi ile mükerrer fatura engelleyen `InvoiceNFT`
* 30 günlük TWAB hazine kanıtı ve kademeli limit (2% / 8% / 20%) sunan `ReputationRegistry`
* Ters açık artırma, atomik fonlama ve temerrüt kara listesi içeren `FactoringMarket`
* Monad Testnet üzerinde çalışan Mock USDC + 3 rollü Next.js demo paneli

### MVP Dışında (V2'ye Ertelendi)
* Gerçek banka / GİB / Peppol API bağlantısı
* Parçalı (fractional) çoklu yatırımcı havuzları ve ikincil piyasa borsası
* Zincir üstü otomatik Safe Guard modülü ve ZK hazine ispatı

---

## Faz Bazlı Çalışma Planı

### Faz 1: Çekirdek Akıllı Sözleşmeler ve Testler
- [ ] Foundry projesini kur, OpenZeppelin bağımlılıklarını ekle.
- [ ] `ReputationRegistry.sol`, `InvoiceNFT.sol`, `FactoringMarket.sol` ve `MockUSDC.sol` sözleşmelerini tamamla.
- [ ] Kritik test senaryolarını yaz ve geçir:
  - [ ] Aynı kanonik parmak iziyle ikinci fatura basımının reddedilmesi.
  - [ ] Alıcı onayı olmadan faturanın listelenememesi.
  - [ ] Kredi limiti aşımında listelemenin ve eşzamanlı açık artırmada `finalizeAuction` işleminin güvenli iptali.
  - [ ] Ters açık artırmada önceki teklif sahibine anlık USDC iadesi.
  - [ ] Zamanında ödeme sonrası `settledCount`, `uniqueSuppliers` ve kredi limitinin artması.
  - [ ] Aynı tedarikçiyle tekrar işlemde `uniqueSuppliers` sayısının artmaması (wash factoring testi).
  - [ ] Vade + 7 gün sonrası `reportDefault` çağrısıyla alıcı limitinin sıfırlanması.

### Faz 2: Monad Testnet Dağıtımı ve Veri Hazırlığı
- [ ] `script/Deploy.s.sol` dosyasını yaz (`ReputationRegistry` -> `InvoiceNFT` -> `FactoringMarket` -> `setMarket` bağlantıları).
- [ ] Monad Testnet'e dağıt ve sözleşmeleri doğrula.
- [ ] Demo için 1 onaylı DAO alıcı profili (`250.000 USDC` TWAB), 2 tedarikçi ve 2 finansör cüzdanına test USDC + MON dağıt.
- [ ] Adresleri ve ABI dosyalarını `deployments/monad-testnet.json` altına aktar.

### Faz 3: Frontend (Next.js + Viem / Wagmi)
- [ ] Monad Testnet ağ yapılandırması ve cüzdan bağlantısını kur.
- [ ] **Tedarikçi Paneli:** Fatura formu (otomatik kanonik `keccak256` parmak izi), NFT basımı, açık artırma başlatma ve erken sonlandırma.
- [ ] **Alıcı DAO Paneli:** Bekleyen fatura onay ekranı, güncel kredi limiti / seviye göstergesi, tek tıkla vade ödemesi (`settleInvoice`).
- [ ] **Finansör Paneli:** Aktif açık artırmalar, alıcı hazine & itibar kartı, ters açık artırma teklif verme ve temerrüt bildirimi.
- [ ] Her işlemde 300–600 ms Monad kesinlik süresini ve işlem linkini gösteren canlı durum bildirimleri ekle.

### Faz 4: Canlı Demo Senaryosu ve Son Kontrol
- [ ] 3 dakikalık uçtan uca demo provasını yap:
  1. Tedarikçi fatura basar; aynı faturayı ikinci kez basmayı dener ve **Mükerrer Fatura Reddi** gösterilir.
  2. Alıcı DAO faturayı onaylar (`Verified`).
  3. Finansör 1 ve Finansör 2 ters açık artırmada yarışır; daha düşük iskonto veren kazanır.
  4. Tedarikçi finansmanı onaylar; USDC anında tedarikçiye, NFT finansöre geçer (`Financed`).
  5. Alıcı vade ödemesini yapar; para doğrudan NFT sahibine gider ve alıcının kredi skoru yükselir (`Settled`).
  6. (Opsiyonel) Ayrı bir test faturasında temerrüt tetiklenerek alıcının kara listeye düşmesi gösterilir.
- [ ] Yedek olarak çalışan akışın ekran kaydını al ve pitch sunumunu kilitle.

## Tamamlanma Kriteri (Definition of Done)
* `forge test` tüm birim ve kenar durum testlerinden %100 geçer.
* Monad Testnet üzerinde tüm 6 yaşam döngüsü adımı arayüzden hatasız çalışır.
* Hiçbir hassas fatura içeriği veya özel anahtar repo ya da zincir üstünde yer almaz.
