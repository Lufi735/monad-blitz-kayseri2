# TrustInvoice veri katmanı

Frontend klasöründe viem 2.58.14, wagmi 3.7.12, React 19 ve @tanstack/react-query 5 ile doğrulandı. Test için tsx 4 ve TypeScript 5 kullanıldı.

- Next sunucu bileşeninde `await loadDeployment()` çağırın ve sonucu istemciye prop olarak verin. Çalışma dizini frontend olmalı. Sunucu paketine `../deployments/monad-testnet.json` dahil edilmeli.
- Beklenen geçici şema `{chainId: 10143, contracts: {InvoiceNFT, ReputationRegistry, FactoringMarket, MockUSDC}}`. Her kayıt `{address, abi}` içerir. Emir'in çıktısıyla karşılaştırılmalı.
- WagmiProvider için chains.ts içindeki config ve React Query için QueryClientProvider kullanın.
- `useTrustRead(contracts, name, functionName, args, live)` canlı modda 300 ms aralıkla okur. `useTrustWrite(contracts, name, functionName).mutateAsync(args)` değer aktarımı gerektirmeyen çağrılarda receipt, ms ve explorer döndürür. Fonksiyon adları ve argüman sırası gerçek ABI ile kontrol edilmeli.
- Cüzdan ham imzalı işlem döndürebilmeli (eth_signTransaction). Ölçüm imzadan sonra RPC isteği ile makbuz arasındaki süredir. Bağımsız konsensüs kesinliği ölçülmez. Zaman aşımında otomatik tekrar yoktur.
- Önerilen v1 parmak izi `keccak256(abi.encode(supplier, keccak256(bytes(normalizedId))))`. NFKC, uç boşlukları silme, iç boşlukları teke indirme ve Unicode büyük harf dönüşümü uygulanır. Tedarikçi ve fatura numarasının birlikte benzersiz olduğu varsayılır. InvoiceNFT ile mutabakat bekleniyor. Açık fatura verisini göndermeyin.
- `npx tsx --test src/lib/web3.test.ts` yerel RPC taklidi kullanır. `contracts/test/TrustInvoice.t.sol` yalnızca davranış modeli içerir. Gerçek sözleşmeler gelince model bağlantısı değiştirilmeli ve aynı senaryolar gerçek bakiyelerle doğrulanmalı.
