'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Deployment } from '@/lib/contracts';
import { useGracePeriod, useTotalInvoices } from '@/hooks/panels';
import { ExternalLink, Radio, RefreshCw, RotateCcw, Wallet } from 'lucide-react';
import { useAccount, useConnect, useSwitchChain } from 'wagmi';
import { monadTestnet } from 'viem/chains';
import { AppShell } from '../layout';
import { Button, GlassCard, TxToastContainer, type TxToastItem } from '../ui';
import {
  createInitialState,
  fastForwardDefault,
  finalizeAuction,
  formatUsdc,
  mintInvoice,
  placeBid,
  reportDefault,
  resetDemo,
  settleInvoice,
  shortHash,
  startAuction,
  verifyInvoice,
  type MintInvoiceInput,
} from './demoStore';
import { DEPLOYED_CONTRACTS, MONAD_DEPLOYMENT } from './deploymentInfo';
import { SupplierPanel } from './SupplierPanel';
import { BuyerDaoPanel } from './BuyerDaoPanel';
import { FinancierPanel } from './FinancierPanel';
import { useLiveProtocol } from './useLiveProtocol';
import type { ActionResult, RoleTab, VerivoState } from './types';

const DEMO_STEPS = [
  'Aşama 1: Fatura Bas & Çift Kontrol',
  'Aşama 2: Alıcı DAO Onayı',
  'Aşama 3: Ters Açık Artırma',
  'Aşama 4: Anlık Fonlama',
  'Aşama 5: Vade Ödemesi',
  'Aşama 6: Temerrüt Koruması',
] as const;

function WalletPanel({ contracts }: { contracts: Deployment }) {
  const invoices = useTotalInvoices(contracts);
  const grace = useGracePeriod(contracts);
  const { address, isConnected, chainId } = useAccount();
  const { connectors, connect, isPending, error: connectError } = useConnect();
  const { switchChain, isPending: isSwitching } = useSwitchChain();
  const [walletNotice, setWalletNotice] = useState<string | null>(null);
  const [rpcCopied, setRpcCopied] = useState(false);
  const injectedConnector = connectors[0];

  return (
    <GlassCard variant="cobalt" className="p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1.5">
          <p className="heading-display flex items-center gap-2 text-base font-extrabold text-white">
            <Wallet className="h-4 w-4 text-[#cbe9fd]" /> Canlı Cüzdan (Monad Testnet #
            {MONAD_DEPLOYMENT.chainId})
          </p>
          <div className="flex flex-wrap items-center gap-2 text-xs" aria-live="polite">
            <span className="rounded-full border border-[#3781fc]/40 bg-black/35 px-2.5 py-0.5 font-mono text-[11px] text-[#cbe9fd]">
              {invoices.isError || grace.isError
                ? 'Testnet verisi alınamadı'
                : invoices.data === undefined || grace.data === undefined
                  ? 'Sözleşmeler okunuyor…'
                  : `Zincir: ${invoices.data} fatura · ${grace.data} sn grace`}
            </span>
            <button
              type="button"
              onClick={() => {
                void invoices.refetch();
                void grace.refetch();
              }}
              className="rounded-md border border-white/15 bg-white/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-white transition hover:bg-white/20"
            >
              Yenile
            </button>
          </div>
          <p className="text-xs text-slate-200">
            {isConnected ? (
              <span className="font-mono text-[11px]">{address}</span>
            ) : (
              'Canlı Testnet moduna geçip cüzdan bağlayarak gerçek Monad Testnet işlemleri gönderebilirsiniz.'
            )}
          </p>
          {(walletNotice || (!isConnected && connectError?.message)) && (
            <p className="text-xs font-medium text-amber-300" role="alert">
              {walletNotice ?? connectError?.message}
            </p>
          )}
        </div>

        {isConnected ? (
          chainId !== monadTestnet.id ? (
            <Button
              size="sm"
              disabled={isSwitching}
              onClick={() => switchChain({ chainId: monadTestnet.id })}
            >
              Monad Testnet&apos;e Geç
            </Button>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full border border-emerald-400/45 bg-emerald-500/15 px-3 py-1 font-mono text-xs font-semibold text-emerald-200">
                Bağlı · #{MONAD_DEPLOYMENT.chainId}
              </span>
              <button
                type="button"
                onClick={async () => {
                  const eth = (
                    window as {
                      ethereum?: {
                        request?: (args: { method: string; params?: unknown[] }) => Promise<unknown>;
                      };
                    }
                  ).ethereum;
                  if (!eth?.request) {
                    setWalletNotice('Cüzdan sağlayıcısı bulunamadı.');
                    return;
                  }
                  try {
                    await eth.request({
                      method: 'wallet_addEthereumChain',
                      params: [
                        {
                          chainId: '0x279f',
                          chainName: 'Monad Testnet (Ankr)',
                          nativeCurrency: { name: 'Monad', symbol: 'MON', decimals: 18 },
                          rpcUrls: ['https://rpc.ankr.com/monad_testnet'],
                          blockExplorerUrls: ['https://testnet.monadvision.com'],
                        },
                      ],
                    });
                    await eth.request({
                      method: 'wallet_switchEthereumChain',
                      params: [{ chainId: '0x279f' }],
                    });
                    setWalletNotice(
                      'Ankr RPC eklendi. MetaMask hâlâ eski RPC’yi kullanıyorsa: Ağlar → Monad Testnet → ⋮ Düzenle → Varsayılan RPC olarak https://rpc.ankr.com/monad_testnet seçin.',
                    );
                  } catch {
                    setWalletNotice(
                      'Cüzdan RPC güncellemesini desteklemiyorsa telefon internetine (hotspot) geçin veya RPC URL’sini elle https://rpc.ankr.com/monad_testnet yapın.',
                    );
                  }
                }}
                className="rounded-md border border-[#3781fc]/45 bg-[#03195b]/70 px-2.5 py-1 text-[11px] font-semibold text-[#cbe9fd] transition hover:bg-[#1951fc]/35"
              >
                Hızlı RPC (Ankr)
              </button>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText('https://rpc.ankr.com/monad_testnet');
                    setRpcCopied(true);
                    window.setTimeout(() => setRpcCopied(false), 1800);
                  } catch {
                    setWalletNotice('RPC URL: https://rpc.ankr.com/monad_testnet');
                  }
                }}
                className="rounded-md border border-white/15 bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-slate-200 transition hover:bg-white/20"
              >
                {rpcCopied ? 'Kopyalandı ✓' : 'Ankr RPC Kopyala'}
              </button>
            </div>
          )
        ) : (
          <Button
            size="sm"
            disabled={isPending}
            onClick={() => {
              const hasProvider =
                typeof window !== 'undefined' &&
                Boolean((window as { ethereum?: unknown }).ethereum);
              if (!hasProvider || !injectedConnector) {
                setWalletNotice(
                  'Tarayıcıda EVM cüzdan eklentisi (MetaMask / Rabby / Phantom) bulunamadı.',
                );
                return;
              }
              setWalletNotice(null);
              connect({ connector: injectedConnector });
            }}
          >
            {isPending ? 'Bağlanıyor…' : 'Cüzdanı Bağla'}
          </Button>
        )}
      </div>
    </GlassCard>
  );
}

export function VerivoWorkspace({ contracts }: { contracts: Deployment }) {
  const [mounted, setMounted] = useState(false);
  const [mode, setMode] = useState<'demo' | 'live'>('demo');
  const [demoState, setDemoState] = useState<VerivoState | null>(null);
  const [nowSec, setNowSec] = useState(0);
  const [roleTab, setRoleTab] = useState<RoleTab>('supplier');
  const [activeActorId, setActiveActorId] = useState('supplier-1');
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [showWallet, setShowWallet] = useState(false);
  const [dismissedToastIds, setDismissedToastIds] = useState<Record<string, boolean>>({});
  const live = useLiveProtocol(contracts, mode === 'live');
  const isLiveMode = mode === 'live';

  useEffect(() => {
    const initialNow = Math.floor(Date.now() / 1000);
    setDemoState(createInitialState(initialNow));
    setNowSec(initialNow);
    setMounted(true);
    const intervalId = window.setInterval(() => {
      setNowSec(Math.floor(Date.now() / 1000));
    }, 1000);
    return () => window.clearInterval(intervalId);
  }, []);

  const activeActor = useMemo(
    () => demoState?.actors.find((a) => a.id === activeActorId) ?? demoState?.actors[0],
    [demoState, activeActorId],
  );

  const applyResult = useCallback((result: ActionResult) => {
    setDemoState(result.state);
  }, []);

  const runAction = useCallback(
    async (label: string, action: () => Promise<ActionResult>) => {
      setBusyAction(label);
      try {
        const result = await action();
        applyResult(result);
      } finally {
        setBusyAction(null);
      }
    },
    [applyResult],
  );

  const handleMint = useCallback(
    async (input: MintInvoiceInput) => {
      if (!demoState) return;
      await runAction('mintInvoice', () => mintInvoice(demoState, input));
    },
    [demoState, runAction],
  );

  const handleVerify = useCallback(
    async (invoiceId: string) => {
      if (!demoState) return;
      await runAction('verifyInvoice', () => verifyInvoice(demoState, invoiceId));
    },
    [demoState, runAction],
  );

  const handleStartAuction = useCallback(
    async (invoiceId: string) => {
      if (!demoState) return;
      await runAction('startAuction', () => startAuction(demoState, invoiceId));
    },
    [demoState, runAction],
  );

  const handlePlaceBid = useCallback(
    async (auctionId: string, discountBps: number) => {
      if (!demoState) return;
      const bidder =
        demoState.actors.find((a) => a.id === activeActorId && a.role === 'financier') ??
        demoState.actors.find((a) => a.role === 'financier');
      if (!bidder) return;
      await runAction('placeBid', () =>
        placeBid(demoState, { auctionId, bidder: bidder.address, discountBps }),
      );
    },
    [demoState, runAction, activeActorId],
  );

  const handleFinalizeAuction = useCallback(
    async (invoiceId: string) => {
      if (!demoState) return;
      await runAction('finalizeAuction', () => finalizeAuction(demoState, invoiceId));
    },
    [demoState, runAction],
  );

  const handleSettle = useCallback(
    async (invoiceId: string) => {
      if (!demoState) return;
      await runAction('settleInvoice', () => settleInvoice(demoState, invoiceId));
    },
    [demoState, runAction],
  );

  const handleReportDefault = useCallback(
    async (invoiceId: string) => {
      if (!demoState) return;
      await runAction('reportDefault', () => reportDefault(demoState, invoiceId));
    },
    [demoState, runAction],
  );

  const handleFastForward = useCallback(
    async (invoiceId: string) => {
      if (!demoState) return;
      setBusyAction('fastForwardDefault');
      try {
        applyResult(fastForwardDefault(demoState, invoiceId));
      } finally {
        setBusyAction(null);
      }
    },
    [demoState, applyResult],
  );

  const handleReset = useCallback(() => {
    setBusyAction('resetDemo');
    try {
      applyResult(resetDemo());
      setRoleTab('supplier');
      setActiveActorId('supplier-1');
      setDismissedToastIds({});
    } finally {
      setBusyAction(null);
    }
  }, [applyResult]);

  const handleRoleChange = useCallback(
    (nextRole: RoleTab) => {
      setRoleTab(nextRole);
      if (isLiveMode) return;
      const actorForRole = demoState?.actors.find((a) => a.role === nextRole);
      if (actorForRole) setActiveActorId(actorForRole.id);
    },
    [demoState, isLiveMode],
  );

  const activeState = isLiveMode ? live.liveState : demoState;
  const activeAddressForRole = isLiveMode
    ? live.connectedAddress ?? live.liveState.actors[0]?.address ?? ''
    : activeActor?.address ?? '';

  const completedSteps = useMemo(() => {
    const telemetry = activeState?.telemetry ?? [];
    const hasFinalized = (action: string) =>
      telemetry.some((t) => t.action === action && t.status === 'Finalized');
    return [
      hasFinalized('mintInvoice'),
      hasFinalized('verifyInvoice'),
      hasFinalized('startAuction') || hasFinalized('listInvoice') || hasFinalized('placeBid'),
      hasFinalized('finalizeAuction'),
      hasFinalized('settleInvoice'),
      hasFinalized('reportDefault'),
    ];
  }, [activeState]);

  const roleCounts = useMemo(() => {
    if (!activeState) return undefined;
    return {
      supplier:
        isLiveMode && live.connectedAddress
          ? activeState.invoices.filter(
              (i) => i.supplier.toLowerCase() === live.connectedAddress!.toLowerCase(),
            ).length
          : activeState.invoices.length,
      buyer: activeState.invoices.filter(
        (i) =>
          i.buyer.toLowerCase() === activeState.buyer.address.toLowerCase() &&
          i.status === 'Pending',
      ).length,
      financier: activeState.auctions.filter((a) => a.status === 'Open').length,
    };
  }, [activeState, activeActor, activeAddressForRole, isLiveMode]);

  const toastItems: TxToastItem[] = useMemo(() => {
    if (!activeState) return [];
    return activeState.telemetry
      .filter((tx) => !dismissedToastIds[tx.id])
      .slice(0, 3)
      .map((tx) => ({
        id: tx.id,
        status: tx.status === 'Finalized' ? 'confirmed' : 'error',
        title: isLiveMode
          ? tx.status === 'Finalized'
            ? `${tx.action} · On-chain`
            : `${tx.action} · İşlem doğrulanamadı`
          : tx.status === 'Finalized'
            ? `${tx.action} · Simülasyon`
            : `${tx.action} Reddedildi · Simülasyon`,
        message: tx.summary,
        latencyMs: isLiveMode && tx.status === 'Finalized' ? tx.finalityMs : undefined,
        txHash: isLiveMode && tx.txHash ? tx.txHash : undefined,
        explorerUrl: isLiveMode ? tx.explorerUrl : undefined,
        actionTag: tx.action,
      }));
  }, [activeState, dismissedToastIds, isLiveMode]);

  const currentStepIndex = completedSteps.findIndex((done) => !done);
  const completedCount = completedSteps.filter(Boolean).length;
  const visibleActors = useMemo(
    () => demoState?.actors.filter((actor) => actor.role === roleTab) ?? [],
    [demoState, roleTab],
  );

  if (!mounted || !demoState || !activeActor || !activeState) {
    return (
      <main className="aurora-bg flex min-h-screen items-center justify-center bg-[#04060d] text-sm font-semibold text-slate-300">
        Verivo yükleniyor…
      </main>
    );
  }

  const busy = isLiveMode ? live.busyAction !== null : busyAction !== null;

  return (
    <>
      <AppShell
        activeRole={roleTab}
        onRoleChange={handleRoleChange}
        roleCounts={roleCounts}
        showFaucetBar={isLiveMode}
        faucetBarProps={{
          activeWalletLabel: live.isConnected ? 'Monad Testnet Cüzdanı' : 'Cüzdan Bağlı Değil',
          activeWalletAddress: live.connectedAddress,
          usdcBalanceLabel: live.isConnected ? formatUsdc(live.walletUsdcBalance) : undefined,
          contractAddress: contracts.FactoringMarket.address,
          explorerBaseUrl: MONAD_DEPLOYMENT.explorerUrl,
          onMintMockUsdc:
            live.isConnected && live.isCorrectChain ? () => void live.claimFaucet(10000) : undefined,
          mintingUsdc: live.busyAction === 'faucet',
          extraSlot: (
            <Button
              variant="ghost"
              size="sm"
              loading={live.isRefreshing}
              onClick={() => void live.refresh()}
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
              className="border border-white/10"
            >
              Yenile
            </Button>
          ),
        }}
        navbarProps={{
          chainId: MONAD_DEPLOYMENT.chainId,
          simulationMode: false,
          explorerContractUrl: `${MONAD_DEPLOYMENT.explorerUrl}/address/${contracts.FactoringMarket.address}`,
          isConnectedToMonad: !isLiveMode || (live.isConnected && live.isCorrectChain),
          actionsSlot: (
            <div className="flex items-center gap-2">
              <div className="inline-flex rounded-lg border border-white/12 bg-black/40 p-0.5">
                <button
                  type="button"
                  onClick={() => setMode('demo')}
                  className={`whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                    !isLiveMode ? 'bg-amber-400/20 text-amber-100' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Simülasyon
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('live');
                    setShowWallet(true);
                  }}
                  className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                    isLiveMode
                      ? 'bg-emerald-500/25 text-emerald-100'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Radio className="h-3 w-3" />
                  Canlı Testnet
                </button>
              </div>
              <Button
                variant={showWallet ? 'primary' : 'secondary'}
                size="sm"
                onClick={() => setShowWallet((v) => !v)}
                leftIcon={<Wallet className="h-3.5 w-3.5" />}
              >
                Cüzdan
              </Button>
              {!isLiveMode && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleReset}
                  leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                  className="border border-white/10 hover:border-red-400/50"
                >
                  Sıfırla
                </Button>
              )}
            </div>
          ),
        }}
        footerNote={
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <strong className="font-semibold text-slate-200">Gate 3:</strong>
              <span>MVP: Snapshot TWAB</span>
              <span>·</span>
              <span className="font-mono text-[#cbe9fd]">
                gracePeriod: {MONAD_DEPLOYMENT.gracePeriodSeconds}s (Mainnet: 7 gün)
              </span>
              <span>·</span>
              <span>V2: Safe/ZK</span>
            </p>
            <div className="flex flex-wrap items-center gap-1.5">
              <a
                href="https://blitz.devnads.com"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-full border border-[#3781fc]/40 bg-[#1951fc]/15 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#cbe9fd] transition hover:text-white"
              >
                Faucet ↗
              </a>
              {DEPLOYED_CONTRACTS.map((contract) => (
                <a
                  key={contract.name}
                  href={contract.explorerUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-full border border-white/12 bg-black/35 px-2.5 py-0.5 font-mono text-[11px] text-slate-300 transition hover:border-[#3781fc]/60 hover:text-white"
                >
                  <span>{contract.name}</span>
                  <span className="text-slate-500">{shortHash(contract.address)}</span>
                  <ExternalLink className="h-2.5 w-2.5 text-emerald-300" />
                </a>
              ))}
            </div>
          </div>
        }
      >
        <div className="space-y-4">
          {showWallet && <WalletPanel contracts={contracts} />}

          {/* Mode-specific top control strip */}
          {isLiveMode ? (
            <GlassCard variant="cobalt" className="space-y-3 p-4">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <label className="min-w-[260px] flex-1">
                  <span className="mb-1 block font-mono text-[10px] font-bold uppercase tracking-wider text-[#cbe9fd]">
                    İncelenen Alıcı DAO Adresi (ReputationRegistry)
                  </span>
                  <input
                    value={live.buyerAddressInput}
                    onChange={(e) => live.setBuyerAddressInput(e.target.value)}
                    placeholder="0x... (seed edilmiş DAO adresi)"
                    className="w-full rounded-xl border border-[#cbe9fd]/20 bg-[#060a18]/85 px-3.5 py-2 font-mono text-xs text-white outline-none focus:border-[#3781fc]"
                  />
                </label>
                <div className="text-right text-xs text-slate-300">
                  <p className="font-mono text-[11px] text-[#cbe9fd]">
                    Canlı durum · {live.liveState.invoices.length} fatura ·{' '}
                    {live.liveState.auctions.length} açık artırma
                  </p>
                  {live.lastError && (
                    <p className="mt-1 text-[11px] font-semibold text-red-300">{live.lastError}</p>
                  )}
                </div>
              </div>
              {!live.isConnected && (
                <p className="text-xs font-semibold text-amber-200">
                  Zincire işlem göndermek için sağ üstten Cüzdan&apos;ı Monad Testnet (#
                  {MONAD_DEPLOYMENT.chainId}) ağına bağlayın.
                </p>
              )}
            </GlassCard>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3 px-1">
              <div className="flex flex-wrap items-center gap-2">
                {visibleActors.map((actor) => {
                  const selected = actor.id === activeActor.id;
                  return (
                    <button
                      key={actor.id}
                      type="button"
                      onClick={() => {
                        setActiveActorId(actor.id);
                        setRoleTab(actor.role);
                      }}
                      className={`inline-flex items-center gap-2.5 rounded-lg px-3.5 py-2 text-xs transition-all ${
                        selected
                          ? 'cobalt-pill font-bold text-white'
                          : 'border border-white/15 bg-white/[0.04] text-slate-300 hover:border-[#3781fc]/55 hover:bg-white/[0.08] hover:text-white'
                      }`}
                    >
                      <span>{actor.label}</span>
                      <span
                        className={`font-mono text-[11px] tabular-nums ${
                          selected ? 'text-[#cbe9fd]' : 'text-slate-400'
                        }`}
                      >
                        {formatUsdc(actor.usdcBalance)}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div
                aria-label="Demo aşama ilerlemesi"
                className="flex flex-wrap items-center gap-2.5 rounded-lg border border-white/12 bg-black/35 px-3 py-1.5"
              >
                <span className="rounded-md bg-white/10 px-2 py-0.5 font-mono text-[11px] font-bold text-[#cbe9fd]">
                  {completedCount}/6 Tamamlandı
                </span>
                <div className="flex items-center gap-1.5">
                  {DEMO_STEPS.map((step, index) => {
                    const done = completedSteps[index] ?? false;
                    const current = index === currentStepIndex;
                    return (
                      <span
                        key={step}
                        title={`${step} (${done ? 'Tamamlandı' : current ? 'Sıradaki' : 'Bekliyor'})`}
                        className={`h-2 w-2 rounded-full transition-all ${
                          done
                            ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.75)]'
                            : current
                              ? 'bg-[#3781fc] shadow-[0_0_10px_rgba(55,129,252,0.9)] pulse-dot'
                              : 'bg-white/20'
                        }`}
                      />
                    );
                  })}
                </div>
                <span className="text-xs font-semibold text-white">
                  {currentStepIndex === -1
                    ? 'Tüm aşamalar tamamlandı ✓'
                    : DEMO_STEPS[currentStepIndex]}
                </span>
              </div>
            </div>
          )}

          {/* Active Role Panel */}
          <div key={`${mode}-${roleTab}`} className="panel-enter">
            {roleTab === 'supplier' && (
              <SupplierPanel
                contracts={contracts}
                state={activeState}
                nowSec={nowSec}
                activeActorAddress={activeAddressForRole}
                busy={busy}
                isLiveMode={isLiveMode}
                onMint={isLiveMode ? live.mintInvoice : handleMint}
                onStartAuction={isLiveMode ? (id) => live.startAuction(id) : handleStartAuction}
                onFinalizeAuction={isLiveMode ? live.finalizeAuction : handleFinalizeAuction}
              />
            )}
            {roleTab === 'buyer' && (
              <BuyerDaoPanel
                state={activeState}
                nowSec={nowSec}
                busy={busy}
                onVerify={isLiveMode ? live.verifyInvoice : handleVerify}
                onSettle={isLiveMode ? live.settleInvoice : handleSettle}
              />
            )}
            {roleTab === 'financier' && (
              <FinancierPanel
                state={activeState}
                nowSec={nowSec}
                activeActorAddress={activeAddressForRole}
                busy={busy}
                isLiveMode={isLiveMode}
                onPlaceBid={isLiveMode ? live.placeBid : handlePlaceBid}
                onReportDefault={isLiveMode ? live.reportDefault : handleReportDefault}
                onFastForwardDefault={handleFastForward}
              />
            )}
          </div>
        </div>
      </AppShell>

      <TxToastContainer
        toasts={toastItems}
        onDismiss={(id) =>
          isLiveMode
            ? live.dismissTelemetry(id)
            : setDismissedToastIds((prev) => ({ ...prev, [id]: true }))
        }
      />
    </>
  );
}
