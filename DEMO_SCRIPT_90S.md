# TrustInvoice — 90 Saniyelik Demo Kayıt Rehberi

> **Hatırlatma (`MONAD_BLITZ_RULES.md`):**
> - **Teslimat kapanışı (Submission Freeze):** **16:30** (`blitz.devnads.com`)
> - **Demo sırası = teslimat sırası** (erken teslim avantajlı!)
> - **Maksimum süre:** **90 saniye** (kesin üst sınır, ekran kaydı)

---

## Kayıt Öncesi Kontrol Listesi
- [ ] `git pull origin main` ile tüm ekip değişiklikleri birleştirilmiş durumda.
- [ ] Canlı Monad Testnet cüzdanlarında yeterli test **MON** ve **MockUSDC** var.
- [ ] Tarayıcıda **2 sekme** açık:
  1. Uygulama (canlı site veya `http://localhost:3000`)
  2. MonadVision Explorer (`https://testnet.monadvision.com/address/0xE745B6e076b74339FA9B63dD984B25E40F9Ad95a`)
- [ ] Ekran çözünürlüğü temiz (`1280×720` veya `1920×1080`), gereksiz bildirimler kapalı.
- [ ] Kronometre hazır (**≤ 88 saniye** hedefle).

---

## Saniye Saniye Çekim Akışı

| Zaman | Ekran / Eylem | Kısa Anlatım (Seslendirme) |
|---|---|---|
| **0–15 sn** *(Kanca)* | **Tedarikçi Paneli:** Yeni fatura bas (`mintInvoice`). Hemen ardından **"Aynı Faturayı Tekrar Dene"**ye bas → kırmızı **`DuplicateInvoiceFingerprint`** reddi + `~ms` kesinlik toast'u görünsün. | *"TrustInvoice, Monad üzerinde çift fatura finansmanını kanonik `keccak256` parmak iziyle zincir üstünde engeller. Aynı faturayı ikinci kez basmayı denedik — Monad ~0.6 saniyede anında reddetti."* |
| **15–35 sn** *(Onay & Ters Açık Artırma)* | **Alıcı DAO Paneli:** Faturayı onayla (`Verified`). **Finansör Paneli:** Finansör 1 teklif verir → Finansör 2 daha düşük `bps` teklif verir → **Anlık USDC İadesi** görünür. | *"Alıcı DAO onaylar. Ters açık artırmada finansörler yarışır; daha düşük iskonto veren geldiğinde önceki teklif sahibinin USDC'si aynı işlemde anında iade edilir."* |
| **35–55 sn** *(Atomik Fonlama & İtibar)* | **Tedarikçi Paneli:** `finalizeAuction` → USDC tedarikçiye, NFT finansöre geçer. **Alıcı DAO Paneli:** `settleInvoice` → ödeme doğrudan NFT sahibine gider ve **Tier / kredi limiti yükselir** (aynı tedarikçide `uniqueSuppliers` artmadığını vurgula). | *"Tek atomik işlemde fon ve NFT el değiştirir. Vade ödemesi doğrudan NFT sahibine gider, yeni tedarikçiyle kredi limiti otomatik yükselir; wash factoring engellenir."* |
| **55–80 sn** *(Canlı Temerrüt & Kara Liste)* | Kısa vadeli (`gracePeriod = 30s`) faturada `reportDefault` tetiklenir → **KARA LİSTEDE — Limit: $0** banner'ı çıkar. | *"Vade ve testnet'te 30 saniye (mainnet'te 7 gün) grace period sonrası `reportDefault` çağrıldığında alıcı kara listeye alınır ve limiti sıfırlanır."* |
| **80–90 sn** *(Gate 2 & Gate 3 Kapanış)* | **MonadVision Explorer** sekmesini göster (`FactoringMarket` adresi ve gerçek işlemler). | *"4 sözleşme Monad Testnet'te canlı ve MIP-8 packed. Dürüst not: MVP'de 30 günlük TWAB snapshot olarak giriliyor; otomatik Safe/ZK ispatı V2 kapsamında."* |

---

## Canlı Monad Testnet Adresleri (Videoda / Teslimatta Kullanılacak)
- `MockUSDC`: `0xFdFdD0796FD80e73A10e26a4928F4eB193992df5`
- `ReputationRegistry`: `0x09c2a5604eF77b99f28cD44d6659923C905D600D`
- `InvoiceNFT`: `0xA7589108e1F7849052f6a2AD8f7656AE636DDaB7`
- `FactoringMarket`: `0xE745B6e076b74339FA9B63dD984B25E40F9Ad95a`
- **Explorer:** `https://testnet.monadvision.com`
