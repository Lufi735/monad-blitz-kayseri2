import { createConfig, http, injected, fallback } from 'wagmi'
import { monadTestnet as viemMonadTestnet } from 'viem/chains'

export const monadTestnet = {
  ...viemMonadTestnet,
  rpcUrls: {
    ...viemMonadTestnet.rpcUrls,
    default: {
      http: [
        'https://rpc.ankr.com/monad_testnet',
        'https://monad-testnet.api.onfinality.io/public',
        'https://testnet-rpc.monad.xyz',
      ] as const,
    },
  },
} as unknown as typeof viemMonadTestnet

const rawEndpoints = [
  process.env.NEXT_PUBLIC_MONAD_RPC_URL,
  'https://rpc.ankr.com/monad_testnet',
  'https://monad-testnet.api.onfinality.io/public',
  'https://monad-testnet.drpc.org',
  'https://10143.rpc.thirdweb.com',
  'https://testnet-rpc.monad.xyz',
].filter((url): url is string => Boolean(url))

const uniqueEndpoints = [...new Set(rawEndpoints)]

export const config = createConfig({
  ssr: true,
  connectors: [injected()],
  chains: [monadTestnet],
  transports: {
    [monadTestnet.id]: fallback(
      uniqueEndpoints.map((url, idx) =>
        http(url, {
          retryCount: idx === 0 ? 1 : 0,
          retryDelay: 300,
          ...(idx === 0
            ? {}
            : {
                methods: {
                  exclude: ['eth_sendRawTransactionSync'],
                },
              }),
        }),
      ),
      { retryCount: 0 },
    ),
  },
})
