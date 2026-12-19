# Verivo

Bir nakliye firması bugün teslim ettiği yükün ücretini 30 gün sonra alacak. Firma o kadar beklemek istemezse alacağını bir finansöre devredebilir. Buna faktoring deniyor. Peki 30 günün sonunda müşteri ödemeyi kime yapacak?

Verivo’da bu sorunun cevabını faturanın kaydında tutuyoruz. Tedarikçi, alıcı ve finansör aynı kaydı kendi ekranlarından takip edebiliyor. Alacak el değiştirdiğinde ödemenin kime gideceği de güncelleniyor.

Projeyi Monad Blitz Kayseri’de geliştirdik. Uygulama Monad Testnet üzerinde çalışıyor. Cüzdan bağlamadan incelemek isteyenler için örnek faturalarla açılan bir demo da hazırladık.

## Yerelde çalıştırma

Node.js 24 ve npm ile denedik. Arayüzü açmak için cüzdan bağlamanız veya bir `.env` dosyası hazırlamanız gerekmiyor.

```bash
git clone --recurse-submodules https://github.com/Lufi735/monad-blitz-kayseri2.git
cd monad-blitz-kayseri2/frontend
npm ci
npm run dev
```

[localhost:3000](http://localhost:3000) adresinde uygulama **Demo** modunda açılıyor. Örnek faturalar ve hesaplar hazır geliyor. Sayfayı yenilediğinizde başlangıçtaki verilere dönüyorsunuz.

İlk kez bakıyorsanız tedarikçi ekranındaki fatura numarasını küçük harfle yazıp ekrandaki parmak izini karşılaştırın. Örneğin `inv-42` ve `INV-42` için aynı değeri göreceksiniz. Şimdi sadece vadeyi değiştirin. Numara aynı kaldığı hâlde parmak izi değişecek.

## Bir faturayı takip etmek

Tedarikçinin oluşturduğu fatura önce alıcının ekranına düşüyor. Alıcı onay verene kadar fatura açık artırmaya çıkamıyor. Açık artırmada finansörler iskonto oranı üzerinden teklif veriyor. Daha düşük bir teklif kabul edildiğinde sözleşme önceki teklif sahibinin MockUSDC’sini aynı işlemde iade ediyor.

```mermaid
flowchart LR
    A["Oluşturuldu"] --> B["Alıcı onayladı"]
    B --> C["Açık artırmada"]
    C --> D["Finanse edildi"]
    C -->|İptal| B
    D --> E["Ödendi"]
    D -->|Ek süre geçti ve bildirildi| F["Temerrüt"]
```

Burada NFT’nin işlevi, alacağın o an kime ait olduğunu kaydetmek. Açık artırma başarıyla sonuçlandığında NFT tedarikçiden finansöre geçiyor. Alıcı faturayı ödediğinde sözleşme ödemeyi o anda NFT’yi elinde tutan adrese aktarıyor.

Vade geçince fatura hemen temerrüde düşmüyor. Test ağında 30 saniyelik bir ek süre var. Bu süre de geçtikten sonra yetkili bir adres temerrüdü bildirirse sözleşme alıcıyı kara listeye alıp limitini sıfırlıyor.

### Aynı faturayı nasıl ayırt ediyoruz?

Az önceki örnekte vadenin sonucu değiştirmesinin nedeni, fatura numarasının tek başına yeterli olmaması. İki farklı nakliye firması da yılın ilk faturasına `2026-001` numarasını verebilir.

Verivo parmak izini hesaplarken şu beş alanı kullanıyor.

| Alan | Hesaplamaya giren değer |
| --- | --- |
| Tedarikçi | Faturayı düzenleyen hesabın adresi |
| Alıcı | Ödemeyi yapacak hesabın adresi |
| Fatura numarası | Başındaki ve sonundaki boşluklar silinmiş, içindeki ardışık boşluklar teke indirilmiş ve büyük harfe çevrilmiş metin |
| Tutar | MockUSDC’nin en küçük birimiyle ifade edilen tam sayı |
| Vade | Unix zaman damgası, saniye cinsinden |

[Arayüzdeki hesaplamayı](frontend/src/lib/fingerprint.ts) ve [sözleşmedeki karşılığını](contracts/src/InvoiceNFT.sol) aynı örneklerle test ediyoruz. Sözleşme, daha önce kaydettiği bir parmak izini ikinci kez kabul etmiyor.

Bu kontrolün kapsamı Verivo’ya iletilen parmak izleriyle sınırlı. Örneğin aynı belge farklı bir tutarla girilirse yeni bir parmak izi oluşur. Verivo’nun faturayı aslıyla karşılaştırabileceği bir e-fatura veya banka bağlantısı yok.

### Limiti neden iki kez kontrol ediyoruz?

Bir alıcının kullanılabilir limiti 5.000 MockUSDC olsun. Aynı anda 3.000’er MockUSDC tutarında iki faturası açık artırmaya çıkıyor. İkisi de tek başına limite sığıyor. İlk açık artırma sonuçlandığında ise geriye 2.000 kalıyor.

Sadece listeleme anındaki limite baksaydık ikinci faturayı da finanse etmiş olacaktık. Bu yüzden [FactoringMarket](contracts/src/FactoringMarket.sol) açık artırma sonuçlanırken limiti tekrar kontrol ediyor. Bu örnekte ikinci açık artırma iptal ediliyor, teklif sahibine parası iade ediliyor ve fatura yeniden onaylı duruma dönüyor.

Limit hesabında alıcının 30 günlük ortalama hazine bakiyesini (TWAB) temel alıyoruz. Prototipte bu değeri yönetici giriyor. Sözleşme 30 gün boyunca bakiyeyi kendisi takip etmiyor.

| Alıcının durumu | Ortalama bakiyenin limite ayrılan kısmı |
| --- | ---: |
| Doğrulanmamış, bakiyesi sıfır veya kara listede | %0 |
| Doğrulanmış, henüz ödeme yapmamış | %2 |
| En az bir tedarikçiye ödeme yapmış | %8 |
| En az iki farklı tedarikçiye toplam üç veya daha fazla ödeme yapmış | %20 |

[ReputationRegistry](contracts/src/ReputationRegistry.sol) ödeme sayısıyla farklı tedarikçi sayısını ayrı tutuyor. Aynı firmaya üç ödeme yapan bir alıcı, üç ödemeyi tamamlamış olsa da tek tedarikçiyle çalıştığı için %8 kademesinde kalıyor.

## Demo ile Testnet arasındaki fark

Demo kayıtları tarayıcıda tutuluyor. Tedarikçi ekranındaki **Parmak izini Testnet’te kontrol et** düğmesi ise doğrudan test ağını sorguluyor. Bu yüzden demoda az önce oluşturduğunuz bir faturanın Testnet’te kayıtlı olmadığını görmeniz normal.

Canlı modda uygulama Monad Testnet’ten son 25 faturayı okuyor. Daha eski bir kaydın listede görünmemesi, zincirden silindiği anlamına gelmiyor. İşlem bildirimlerinde gördüğünüz milisaniye değeri de uygulamanın makbuzu ne kadar beklediğini gösteriyor. Cüzdanda onay vermek için harcadığınız süre buna dahil değil.

Testlerde kurgusal fatura bilgileri kullanın. MockUSDC bir test tokenı olsa da zincire yazılan adresler, tutarlar ve vadeler herkese açık.

### Monad Testnet sözleşmeleri

Ağ kimliği `10143`. Arayüzün kullandığı adresler ve ABI’ler [monad-testnet.json](deployments/monad-testnet.json) dosyasında.

| Sözleşme | Testnet adresi | Gezginde aç |
|---|---|---|
| **MockUSDC** | `0xFdFdD0796FD80e73A10e26a4928F4eB193992df5` | [MonadVision ↗](https://testnet.monadvision.com/address/0xFdFdD0796FD80e73A10e26a4928F4eB193992df5) |
| **ReputationRegistry** | `0x09c2a5604eF77b99f28cD44d6659923C905D600D` | [MonadVision ↗](https://testnet.monadvision.com/address/0x09c2a5604eF77b99f28cD44d6659923C905D600D) |
| **InvoiceNFT** | `0xA7589108e1F7849052f6a2AD8f7656AE636DDaB7` | [MonadVision ↗](https://testnet.monadvision.com/address/0xA7589108e1F7849052f6a2AD8f7656AE636DDaB7) |
| **FactoringMarket** | `0xE745B6e076b74339FA9B63dD984B25E40F9Ad95a` | [MonadVision ↗](https://testnet.monadvision.com/address/0xE745B6e076b74339FA9B63dD984B25E40F9Ad95a) |

İlk dağıtımı projeye Verivo adını vermeden önce yaptık. Bu yüzden gezginde NFT koleksiyonu hâlâ `TrustInvoice` (`TINV`) olarak görünebilir. Güncel kaynak kodunda adı `Verivo`, simgesi `VRVO`.

## Geliştirme ve testler

Arayüzdeki bir kaydın nereden geldiğini takip etmek için [VerivoWorkspace.tsx](frontend/src/components/panels/VerivoWorkspace.tsx) iyi bir başlangıç. Bu bileşen, seçilen moda göre [yerel demo verilerini](frontend/src/components/panels/demoStore.ts) veya [canlı sözleşme verilerini](frontend/src/components/panels/useLiveProtocol.ts) panellere aktarıyor.

Aşağıdaki komutları `frontend` klasöründe çalıştırabilirsiniz.

```bash
npm test
npm run typecheck
npm run build
```

`npm test` internet bağlantısı gerektirmiyor. Parmak izi hesabı, cüzdanda reddedilen istekler ve geciken bir yanıtın daha yeni verilerin üzerine yazması gibi durumları burada kontrol ediyoruz.

`npm run test:testnet` ise dağıtılmış sözleşmelerin birbirine doğru bağlandığını ve örnek bir fatura için arayüzle aynı parmak izini ürettiğini kontrol ediyor. Bu test yalnızca okuma yapıyor. Cüzdanla gerçekleştirilen işlemleri uçtan uca kapsamıyor.

Solidity testleri için Foundry gerekiyor. Depo kökünden çalıştırın.

```bash
git submodule update --init --recursive
cd contracts
forge test --root . -vv
```

Yukarıdaki iki açık artırma örneğinin testini [Verivo.t.sol](contracts/test/Verivo.t.sol) dosyasında `test_ConcurrentAuctionsSafelyCancelAndRefundOnLimitBreach` adıyla bulabilirsiniz. Aynı dosyada mükerrer kayıt, alıcı onayı, teklif iadesi ve farklı ek süreler için de testler var.

## Ekip

**Emir** akıllı sözleşmeleri yazıp test ağına dağıttı. **Orkun** sözleşme testleri, parmak izi hesabı ve Web3 veri katmanı üzerinde çalıştı. **Kerem** rol panellerini hazırlayıp canlı moda bağladı. **İso** arayüzü tasarladı, ortak bileşenleri hazırladı ve yayın kontrollerini üstlendi.

[Görev dağılımı](TEAM.md) · [Yol haritası](ROADMAP.md) · [Demo metni](DEMO_SCRIPT_90S.md)
