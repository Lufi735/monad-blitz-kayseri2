# Verivo

**Bir faturanın hikâyesi, ilk kayıttan son ödemeye.**

Monad Blitz Kayseri · 19 Aralık 2026 · Monad Testnet

[Hızlı başlangıç](#hızlı-başlangıç) · [Fatura akışı](#fatura-akışı) · [Sözleşmeler](#sözleşmeler) · [Testler](#testler) · [Ekip](#ekip)

Bir tedarikçi müşterisine 30 gün vadeli bir fatura kesiyor. Müşteri faturayı onaylıyor. Birkaç gün sonra aynı kayıt, bu kez fatura numarasının başında fazladan bir boşlukla, tekrar sisteme giriyor. İki kaydın aynı faturaya ait olduğunu nasıl anlarız?

Verivo’yu geliştirirken bu sorudan yola çıktık. Her faturaya beş bilgiden oluşan bir parmak izi veriyoruz. Aynı parmak izi ikinci kez geldiğinde sözleşme kaydı reddediyor. Ardından tedarikçi, alıcı ve finansör aynı kayıt üzerinden faturanın kimde olduğunu, hangi aşamada bulunduğunu ve ödemenin tamamlanıp tamamlanmadığını görebiliyor.

> **Projenin kapsamı**
>
> Verivo, Monad Testnet üzerinde çalışan bir hackathon prototipi. Demo verileri örnek amaçlıdır. MockUSDC bir test tokenıdır. Uygulama banka, e-fatura veya vergi sistemlerine bağlı değildir.

## Hızlı başlangıç

Arayüzü incelemek için Node.js ve npm yeterli. Projeyi Node.js 24 ile test ettik. Uygulama **Demo** modunda açılır. İlk inceleme için cüzdan, özel anahtar veya yerel blokzincir gerekmez.

```bash
git clone --recurse-submodules https://github.com/Lufi735/monad-blitz-kayseri2.git
cd monad-blitz-kayseri2/frontend
npm ci
npm run dev
```

Tarayıcıda [localhost:3000](http://localhost:3000) adresini açın. İlk olarak tedarikçi panelindeki örnek faturanın numarasına ve parmak izine bakın. Numarayı küçük harfle yazdığınızda parmak izi aynı kalır. Vade değiştiğinde ise yeni bir değer görürsünüz.

### Ekrandaki veriler nereden geliyor?

| | Demo | Canlı |
|---|---|---|
| Veri kaynağı | Tarayıcıdaki örnek kayıtlar | Monad Testnet sözleşmeleri |
| Kimlik | Örnek aktörler | Bağlı cüzdan adresi |
| İşlem geçmişi | Yerel simülasyon | Testnet işlem makbuzları |
| Yenileme | Örnek durum yeniden oluşturulur | Sözleşmelerden güncel veriler okunur |

Demo ekranındaki isteğe bağlı **parmak izi sorgusu** da Testnet’i okur. Bu sorgu yalnızca özeti gönderir ve zincire yeni kayıt yazmaz. Bu yüzden yerel demoda gördüğünüz bir fatura Testnet’te bulunmayabilir.

## Fatura akışı

Faktoring, bir tedarikçinin vadesini beklemeden alacağını bir finansöre devretmesidir. Verivo’da bu süreci üç kişinin gözünden izleyebilirsiniz.

| Rol | Ekranda yanıtını aradığı soru |
|---|---|
| Tedarikçi | Alıcı faturayı onayladı mı? Alacağın sahibi şu anda kim? |
| Alıcı | Hangi faturalar onay bekliyor? Ödemeler geçmişime nasıl yansıdı? |
| Finansör | Açık artırmanın durumu ne? Ödeme yapıldı mı, vade aşıldı mı? |

```mermaid
flowchart LR
    A["Oluşturuldu"] --> B["Alıcı onayladı"]
    B --> C["Açık artırmada"]
    C --> D["Finanse edildi"]
    C -->|İptal| B
    D --> E["Ödendi"]
    D -->|Ek süre geçti ve bildirildi| F["Temerrüt"]
```

Bir fatura açık artırmaya çıktığında finansörler iskonto oranı üzerinden yarışır. Daha düşük bir oran kabul edildiğinde önceki teklif sahibinin test tokenları aynı işlemde iade edilir. Açık artırma sonuçlandığında faturayı temsil eden NFT finansöre geçer. Alıcının ödemesini alan taraf o anda NFT’yi elinde tutan adrestir.

**İki açık artırma aynı anda sonuçlanırsa ne olur?** İki fatura ayrı ayrı bakıldığında alıcının limitine sığabilir. İlk fatura finanse edildiğinde ikinci fatura için yeterli limit kalmayabilir. Bu nedenle sözleşme limiti hem listeleme sırasında hem de açık artırma sonuçlanırken kontrol eder. İkinci kontrol başarısız olursa açık artırma iptal edilir ve teklif iade edilir.

### Aynı fatura nasıl tanınıyor?

Parmak izine **tedarikçi adresi, alıcı adresi, fatura numarası, tutar ve vade** girer. Arayüz önce numarayı standartlaştırır. Baştaki ve sondaki boşlukları siler, art arda gelen boşlukları teke indirir ve harfleri büyütür.

| Girilen numara | Hesaplamada kullanılan numara | Diğer dört alan aynıysa |
|---|---|---|
| `inv-42` | `INV-42` | İlk kayıt |
| `  INV-42  ` | `INV-42` | Aynı parmak izi |
| `INV-43` | `INV-43` | Farklı parmak izi |

[TypeScript kodu](frontend/src/lib/fingerprint.ts) ve [Solidity yardımcı fonksiyonu](contracts/src/InvoiceNFT.sol) aynı alan sırasını ve ABI kodlamasını kullanır. Tutar altı ondalıklı MockUSDC’nin en küçük birimiyle, vade Unix saniyesiyle ifade edilir.

**Kontrolün sınırı önemli.** Sözleşme kendisine iletilen parmak izinin daha önce kullanılıp kullanılmadığını denetler. Belgenin gerçekliğini veya iletilen özetin belgeyle eşleştiğini bağımsız olarak doğrulamaz. Başka platformlardaki kayıtları da göremez.

### Alıcı geçmişi ve limitler

Alıcının başlangıç verisi, 30 günlük zaman ağırlıklı ortalama hazine bakiyesini (TWAB) temsil eden bir kayıttır. Bu sürümde değeri yönetici sağlar. Protokol 30 günlük bakiyeyi kendisi ölçmez.

| Kademe | Koşul | Hazine değerinin limite yansıyan payı |
|---|---|---:|
| 0 | Doğrulanmamış, bakiyesi sıfır veya kara listede | %0 |
| 1 | Doğrulanmış ve pozitif bakiyeli alıcı | %2 |
| 2 | En az bir ödeme ve bir tedarikçi | %8 |
| 3 | En az üç ödeme ve iki farklı tedarikçi | %20 |

Aynı tedarikçiye yapılan üç ödeme, ödeme sayısını üçe çıkarır. Farklı tedarikçi sayısı birde kalır. Böylece aynı iki adres arasındaki tekrarlar tek başına en üst kademeyi açmaz.

Testnet’te vade sonrasındaki ek süre **30 saniye**. Sürenin dolması tek başına faturanın durumunu değiştirmez. Yetkili bir adresin temerrüdü bildirmesi gerekir. Bildirim kabul edildiğinde alıcı kara listeye alınır ve limiti sıfırlanır.

## Sözleşmeler

Monad Testnet ağ kimliği **10143**. Uygulama adresleri ve ABI’leri [dağıtım dosyasından](deployments/monad-testnet.json) okur.

| Sözleşme | Testnet adresi | Gezginde aç |
|---|---|---|
| **MockUSDC** | `0xFdFdD0796FD80e73A10e26a4928F4eB193992df5` | [MonadVision ↗](https://testnet.monadvision.com/address/0xFdFdD0796FD80e73A10e26a4928F4eB193992df5) |
| **ReputationRegistry** | `0x09c2a5604eF77b99f28cD44d6659923C905D600D` | [MonadVision ↗](https://testnet.monadvision.com/address/0x09c2a5604eF77b99f28cD44d6659923C905D600D) |
| **InvoiceNFT** | `0xA7589108e1F7849052f6a2AD8f7656AE636DDaB7` | [MonadVision ↗](https://testnet.monadvision.com/address/0xA7589108e1F7849052f6a2AD8f7656AE636DDaB7) |
| **FactoringMarket** | `0xE745B6e076b74339FA9B63dD984B25E40F9Ad95a` | [MonadVision ↗](https://testnet.monadvision.com/address/0xE745B6e076b74339FA9B63dD984B25E40F9Ad95a) |

> **İsim değişikliği**
>
> Verivo’nun ilk Testnet dağıtımı eski proje adıyla yapıldı. Bu nedenle mevcut InvoiceNFT sözleşmesinde `TrustInvoice` ve `TINV` görebilirsiniz. Güncel kaynak kodunda koleksiyon adı `Verivo`, simgesi `VRVO`. Bu değişiklik mevcut sözleşmelerin adreslerini değiştirmedi.

## Kodda nereden başlamalı?

| Merak ettiğiniz konu | İlgili dosya |
|---|---|
| Fatura kimliği, sahiplik ve durumlar | [InvoiceNFT.sol](contracts/src/InvoiceNFT.sol) |
| Alıcı geçmişi ve limit hesabı | [ReputationRegistry.sol](contracts/src/ReputationRegistry.sol) |
| Açık artırma, iade ve ödeme | [FactoringMarket.sol](contracts/src/FactoringMarket.sol) |
| Örnek kayıtlar ve yerel demo | [demoStore.ts](frontend/src/components/panels/demoStore.ts) |
| Demo ile canlı ekran arasındaki geçiş | [VerivoWorkspace.tsx](frontend/src/components/panels/VerivoWorkspace.tsx) |
| Canlı verilerin okunması ve yenilenmesi | [useLiveProtocol.ts](frontend/src/components/panels/useLiveProtocol.ts) |
| Wagmi, Viem ve işlem makbuzları | [Veri katmanı notları](frontend/src/lib/README.md) |

## Testler

Aşağıdaki iki komut grubunu ayrı ayrı, depo kökünden çalıştırın.

**Arayüz ve veri katmanı**

```bash
cd frontend
npm ci
npm test
npm run typecheck
npm run build
```

Yerel testler parmak izi eşleşmesini, hatalı dağıtım verilerini, cüzdan reddini ve geç dönen yanıtların güncel ekranı değiştirmemesini kontrol eder.

İnternet erişimi olan bir ortamda `frontend` klasöründen `npm run test:testnet` çalıştırabilirsiniz. Bu test sözleşmelerin bağlantılarını, ek süreyi, token hassasiyetini ve örnek parmak izini zincirden okur. Cüzdan işlemi göndermez. Başarılı olması, tüm kullanıcı akışının canlı cüzdanlarla denendiği anlamına gelmez.

**Akıllı sözleşmeler**

Bu bölüm için Foundry gerekir. Alt modüller eksikse ilk komut OpenZeppelin ve forge-std bağımlılıklarını getirir.

```bash
git submodule update --init --recursive
cd contracts
forge test --root . -vv
```

[Verivo.t.sol](contracts/test/Verivo.t.sol) yerel EVM üzerinde çalışır. Mükerrer kayıt, yetki kontrolleri, eşzamanlı açık artırmalar, teklif iadesi ve iki farklı ek süre senaryosunu kapsar.

<details>
<summary><strong>Sık karşılaşılan sorular</strong></summary>

**Canlı ekranda eski bir faturayı neden göremiyorum?**

Panel son 25 faturayı okur. Ekrandaki liste, sözleşmenin tüm geçmişini göstermez.

**Bildirimdeki milisaniye değeri neyi ölçüyor?**

Uygulamanın işlem makbuzunu beklediği süreyi gösterir. Cüzdanın onay ekranında geçirilen süre bu ölçüme dahil değildir. Ağın kesinleşme süresi ayrıca ölçülmez.

**Testnet sorgusu başarısız olursa neyi kontrol etmeliyim?**

Önce ağ bağlantısını ve RPC hizmetinin yanıt verip vermediğini kontrol edin. Okuma isteklerinde hız sınırına karşı yedek bir RPC bulunur. Adres veya ABI değiştiyse dağıtım dosyasını güncelledikten sonra arayüzü yeniden derleyin.

**Gerçek bir fatura kullanabilir miyim?**

Demo için kurgusal bilgiler kullanın. Zincire kaydedilen adresler, tutarlar ve vadeler herkese açıktır. Özel anahtarları ve müşteri belgelerini depoya eklemeyin.

</details>

## Ekip

Verivo’yu **19 Aralık 2026’da Monad Blitz Kayseri** için dört kişi geliştirdik.

| Ekip üyesi | Katkısı |
|---|---|
| Emir | Akıllı sözleşmeler, protokol mimarisi ve Testnet dağıtımı |
| Orkun | Sözleşme testleri, parmak izi ve Web3 veri katmanı |
| Kerem | Next.js uygulaması, rol panelleri ve canlı mod |
| İso | Görsel tasarım, ortak arayüz bileşenleri ve yayın kontrolleri |

[Görev dağılımı](TEAM.md) · [Yol haritası](ROADMAP.md) · [90 saniyelik demo metni](DEMO_SCRIPT_90S.md)
