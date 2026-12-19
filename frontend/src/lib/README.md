# TrustInvoice veri katmanı

Frontend klasöründe viem 2.58.14, wagmi 3.7.12, React 19 ve @tanstack/react-query 5 ile doğrulandı. Test için tsx 4 ve TypeScript 5 kullanıldı.

- Next sunucu bileşeninde `await loadDeployment()` çağırın ve sonucu istemciye prop olarak verin. Çalışma dizini frontend olmalı. Sunucu paketine `../deployments/monad-testnet.json` dahil edilmeli.
- Dosyada chainId 10143 olmalı. addresses ve abis alanları InvoiceNFT, ReputationRegistry, FactoringMarket ve MockUSDC anahtarlarını içerir. Adresler null iken loadDeployment hata verir. Paneli göstermeden önce bu hatayı sunucu tarafında yakalayın.
- WagmiProvider için chains.ts içindeki config ve React Query için QueryClientProvider kullanın.
- `useTrustRead(contracts, name, functionName, args, live)` canlı modda 300 ms aralıkla okur. `useTrustWrite(contracts, name, functionName).mutateAsync(args)` değer aktarımı gerektirmeyen çağrılarda receipt, ms ve explorer döndürür. Panel fonksiyonları için hooks/panels.ts içindeki tipli hook’ları tercih edin. useGetAuction varsayılan olarak canlıdır.
- Cüzdan ham imzalı işlem döndürebilmeli (eth_signTransaction). Ölçüm imzadan sonra RPC isteği ile makbuz arasındaki süredir. Bağımsız konsensüs kesinliği ölçülmez. Zaman aşımında otomatik tekrar yoktur.
- InvoiceNFT.computeFingerprint ile aynı kodlama kullanılır. fingerprint(supplier, buyer, invoiceNumber, faceValue, dueDate) tutarı USDC alt biriminde, vadeyi Unix saniyesinde bigint olarak alır. Numaraya NFKC, kırpma, boşluk birleştirme ve büyük harf dönüşümü uygulanır. Sözleşme normalize edilmiş numara bekler. Açık numarayı zincire göndermeyin.
- `npx tsx --test src/lib/web3.test.ts` yerel RPC taklidi kullanır. `contracts/test/TrustInvoice.t.sol` gerçek sözleşmeleri yerel EVM üzerinde çalıştırır. contracts klasöründe `forge test --root .` kullanın.
