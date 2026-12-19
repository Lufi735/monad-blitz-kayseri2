import { createConfig, http, injected, fallback } from 'wagmi'
import { monadTestnet } from 'viem/chains'

export { monadTestnet }
export const config = createConfig({
  ssr: true,
  connectors: [injected()],
  chains: [monadTestnet],
  transports: { [monadTestnet.id]: fallback([
    http(process.env.NEXT_PUBLIC_MONAD_RPC_URL, { retryCount: 0 }),
    http('https://monad-testnet.drpc.org', {
      retryCount: 0,
      methods: { exclude: ['eth_sendRawTransactionSync', 'eth_sendRawTransaction', 'eth_sendTransaction'] }
    })
  ], { retryCount: 0 }) }
})
