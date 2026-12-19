# TrustInvoice veri katmanı

Frontend klasöründe `npm ci`, `npm test`, `npm run typecheck` ve `npm run build` çalıştırın. `npm run test:testnet` cüzdan kullanmadan zincir kimliğini, kodları, sözleşme bağlantılarını, ek süreyi, ondalık basamakları ve parmak izini doğrular.

- Next sunucu bileşeni `loadDeployment()` ile dağıtımı okur. JSON derlemeye dahil edildiği için adres değişikliklerinde tekrar derleyin. Okuma istekleri için dRPC yedektir. İmzalı işlemler yalnızca birincil RPC’ye gider.
- Dosyada chainId 10143 olmalı. addresses ve abis alanları InvoiceNFT, ReputationRegistry, FactoringMarket ve MockUSDC anahtarlarını içerir. Adresler null iken loadDeployment hata verir. Paneli göstermeden önce bu hatayı sunucu tarafında yakalayın.
- WagmiProvider için chains.ts içindeki config ve React Query için QueryClientProvider kullanın.
- `useTrustRead(contracts, name, functionName, args, live)` canlı modda 300 ms aralıkla okur. `useTrustWrite(contracts, name, functionName).mutateAsync(args)` değer aktarımı gerektirmeyen çağrılarda receipt, ms ve explorer döndürür. Panel fonksiyonları için hooks/panels.ts içindeki tipli hook’ları tercih edin. useGetAuction varsayılan olarak canlıdır.
- Ham imza destekleniyorsa süre senkron RPC isteğinden makbuza kadar ölçülür. Cüzdan imza yöntemini desteklemediğini açıkça bildirirse süre işlem kimliği alındıktan sonra başlar. Her iki değer de makbuz bekleme süresidir. Kullanıcı reddi veya gönderim hatası yeni bir cüzdan isteği başlatmaz.
- InvoiceNFT.computeFingerprint ile aynı kodlama kullanılır. fingerprint(supplier, buyer, invoiceNumber, faceValue, dueDate) tutarı USDC alt biriminde, vadeyi Unix saniyesinde bigint olarak alır. Numaraya NFKC, kırpma, boşluk birleştirme ve büyük harf dönüşümü uygulanır. Sözleşme normalize edilmiş numara bekler. Açık numarayı zincire göndermeyin.
- `npm test` yerel RPC taklidi kullanır. `contracts/test/TrustInvoice.t.sol` gerçek sözleşmeleri yerel EVM üzerinde çalıştırır. contracts klasöründe `forge test --root .` kullanın.
