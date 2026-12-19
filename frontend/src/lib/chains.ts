import { createConfig, http } from 'wagmi'
import { monadTestnet } from 'viem/chains'

export { monadTestnet }
export const config = createConfig({
  ssr: true,
  chains: [monadTestnet],
  transports: { [monadTestnet.id]: http(undefined, { retryCount: 0 }) }
})
