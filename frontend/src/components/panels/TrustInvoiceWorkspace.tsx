'use client';

import type { Deployment } from '@/lib/contracts';
import { useGracePeriod, useTotalInvoices } from '@/hooks/panels';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  FileText,
  Gavel,
  Landmark,
  RotateCcw,
  Truck,
  Wallet,
  XCircle,
  Zap,
} from 'lucide-react';
import { useAccount, useConnect, useSwitchChain } from 'wagmi';
import { monadTestnet } from 'viem/chains';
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
import type { ActionResult, RoleTab, TrustInvoiceState } from './types';

const ROLE_TABS: Array<{ id: RoleTab; label: string; icon: typeof Truck }> = [
  { id: 'supplier', label: 'Tedarikçi', icon: Truck },
  { id: 'buyer', label: 'Alıcı DAO', icon: Landmark },
  { id: 'financier', label: 'Finansör', icon: Gavel },
];

const DEMO_STEPS = [
  '1. Mint & Dedup',
  '2. DAO Onay',
  '3. Ters Açık Artırma',
  '4. Atomik Fonlama',
  '5. Ödeme & Skor',
  '6. Temerrüt',
] as const;

function WalletPanel({ contracts }: { contracts: Deployment }) {
  const invoices = useTotalInvoices(contracts);
  const grace = useGracePeriod(contracts);
  const { address, isConnected, chainId } = useAccount();
  const { connectors, connect, isPending } = useConnect();
  const { switchChain, isPending: isSwitching } = useSwitchChain();
  const injectedConnector = connectors[0];

  return (
    <div className="rounded-xl border border-white/10 bg-black/40 p-4">
      <p className="mb-1 flex items-center gap-2 text-sm font-semibold text-zinc-100">
        <Wallet className="h-4 w-4 text-[#836EF9]" /> Canlı Cüzdan (Wagmi)
      </p>
      <p className="mb-3 text-xs leading-relaxed text-zinc-400">
        Monad Testnet · Salt okunur zincir verisi
      </p>
      <p className="mb-3 text-xs text-zinc-200" aria-live="polite">
        {invoices.isError || grace.isError ? 'Testnet verisi alınamadı' :
          invoices.data === undefined || grace.data === undefined ? 'Sözleşmeler okunuyor…' :
          `Toplam fatura ${invoices.data} · Temerrüt ek süresi ${grace.data} sn`}
        <button className="ml-3 underline" onClick={() => { void invoices.refetch(); void grace.refetch(); }}>Yenile</button>
      </p>
      {isConnected ? (
        <div className="space-y-2 text-xs text-zinc-300">
          <p className="break-all font-mono text-[12px] text-zinc-100">{address}</p>
          <p>
            Ağ: <span className="font-mono tabular-nums">{chainId}</span>
            {chainId === monadTestnet.id ? ' (Monad Testnet ✓)' : ' — Monad Testnet değil'}
          </p>
          {chainId !== monadTestnet.id && (
            <button
              type="button"
              disabled={isSwitching}
              onClick={() => switchChain({ chainId: monadTestnet.id })}
              className="rounded-md bg-[#836EF9] px-3 py-2 text-xs font-semibold text-white disabled:opacity-40"
            >
              Monad Testnet&apos;e Geç
            </button>
          )}
        </div>
      ) : (
        <button
          type="button"
          disabled={isPending || !injectedConnector}
          onClick={() => injectedConnector && connect({ connector: injectedConnector })}
          className="rounded-md bg-[#836EF9] px-3 py-2 text-xs font-semibold text-white disabled:opacity-40"
        >
          {isPending ? 'Bağlanıyor…' : 'Cüzdanı Bağla (Injected)'}
        </button>
      )}
    </div>
  );
}

export function TrustInvoiceWorkspace({ contracts }: { contracts: Deployment }) {
  const [mounted, setMounted] = useState(false);
  const [demoState, setDemoState] = useState<TrustInvoiceState | null>(null);
  const [nowSec, setNowSec] = useState(0);
  const [roleTab, setRoleTab] = useState<RoleTab>('supplier');
  const [activeActorId, setActiveActorId] = useState('supplier-1');
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [showWallet, setShowWallet] = useState(false);

  // Browser-only clock/state seeding runs in useEffect to avoid hydration mismatch.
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
    } finally {
      setBusyAction(null);
    }
  }, [applyResult]);

  const completedSteps = useMemo(() => {
    const telemetry = demoState?.telemetry ?? [];
    const hasFinalized = (action: string) =>
      telemetry.some((t) => t.action === action && t.status === 'Finalized');
    return [
      telemetry.some((t) => t.action === 'mintInvoice'),
      hasFinalized('verifyInvoice'),
      hasFinalized('startAuction') || hasFinalized('placeBid'),
      hasFinalized('finalizeAuction'),
      hasFinalized('settleInvoice'),
      hasFinalized('reportDefault'),
    ];
  }, [demoState]);

  const currentStepIndex = completedSteps.findIndex((done) => !done);

  if (!mounted || !demoState || !activeActor) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#07070D] text-sm text-zinc-400">
        TrustInvoice yükleniyor…
      </main>
    );
  }

  const busy = busyAction !== null;

  return (
    <main className="min-h-screen bg-[#07070D] text-zinc-100">
      <div className="mx-auto w-full max-w-[1600px] px-4 pb-28 pt-4 sm:px-6 lg:px-8">
        {/* Top bar */}
        <header className="flex flex-wrap items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#836EF9]">
              <FileText className="h-5 w-5 text-white" />
            </span>
            <div className="leading-tight">
              <p className="text-base font-bold tracking-tight text-white">TrustInvoice</p>
              <p className="text-[11px] text-zinc-400">B2B Fatura Faktoring · Monad Testnet</p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#836EF9]/50 bg-[#836EF9]/15 px-3 py-1.5 text-[11px] font-medium text-[#D6CCFF]">
            <Zap className="h-3.5 w-3.5" />
            ~0.6s finality · eth_sendRawTransactionSync
          </span>

          <span className="rounded-full border border-amber-400/50 bg-amber-400/10 px-3 py-1.5 text-[11px] font-semibold text-amber-200">
            Rol panelleri · Simülasyon
          </span>

          <nav className="ml-auto flex items-center gap-1.5" aria-label="Rol seçimi">
            {ROLE_TABS.map((tab) => {
              const Icon = tab.icon;
              const selected = roleTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setRoleTab(tab.id);
                    const actorForRole = demoState.actors.find((a) => a.role === tab.id);
                    if (actorForRole) setActiveActorId(actorForRole.id);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
                    selected
                      ? 'bg-[#836EF9] text-white'
                      : 'border border-white/10 text-zinc-300 hover:border-[#836EF9]/60 hover:text-white'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {tab.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setShowWallet((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium ${
                showWallet
                  ? 'border border-[#836EF9] text-white'
                  : 'border border-white/10 text-zinc-300 hover:border-[#836EF9]/60 hover:text-white'
              }`}
            >
              <Wallet className="h-4 w-4" />
              Cüzdan
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-2 text-sm text-zinc-300 hover:border-red-400/60 hover:text-white"
            >
              <RotateCcw className="h-4 w-4" />
              Demo Sıfırla
            </button>
          </nav>
        </header>

        {showWallet && (
          <div className="mt-3">
            <WalletPanel contracts={contracts} />
          </div>
        )}

        {/* Quick demo actor bar */}
        <div className="mt-3 flex flex-wrap items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3">
          <span className="mr-1 text-[11px] font-semibold uppercase tracking-wide text-zinc-500">
            Hızlı Demo Aktörü
          </span>
          {demoState.actors.map((actor) => {
            const selected = actor.id === activeActor.id;
            return (
              <button
                key={actor.id}
                type="button"
                onClick={() => {
                  setActiveActorId(actor.id);
                  setRoleTab(actor.role);
                }}
                className={`rounded-lg border px-3 py-2 text-left text-xs transition ${
                  selected
                    ? 'border-[#836EF9] bg-[#836EF9]/20 text-white'
                    : 'border-white/10 text-zinc-300 hover:border-[#836EF9]/50'
                }`}
              >
                <span className="block font-medium">{actor.label}</span>
                <span className="mt-0.5 block font-mono tabular-nums text-[11px] text-zinc-400">
                  {formatUsdc(actor.usdcBalance)} MockUSDC
                </span>
              </button>
            );
          })}
          <span className="ml-auto hidden text-[11px] text-zinc-500 lg:block">
            Cüzdan popup&apos;sız 90sn akış — aktif aktör: {activeActor.label}
          </span>
        </div>

        {/* 90s demo tracker */}
        <div className="mt-3 rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-zinc-500">
            90 Saniyelik Demo Akışı
          </p>
          <ol className="flex flex-wrap gap-2">
            {DEMO_STEPS.map((step, index) => {
              const done = completedSteps[index] ?? false;
              const current = index === currentStepIndex;
              return (
                <li
                  key={step}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium ${
                    done
                      ? 'border-emerald-400/50 bg-emerald-400/10 text-emerald-300'
                      : current
                        ? 'border-[#836EF9] bg-[#836EF9]/20 text-white'
                        : 'border-white/10 text-zinc-500'
                  }`}
                >
                  {done ? (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  ) : (
                    <span className="font-mono tabular-nums">{index + 1}</span>
                  )}
                  {step}
                </li>
              );
            })}
          </ol>
        </div>

        {/* Panels */}
        <div className="mt-5">
          {roleTab === 'supplier' && (
            <SupplierPanel
              state={demoState}
              nowSec={nowSec}
              activeActorAddress={activeActor.address}
              busy={busy}
              onMint={handleMint}
              onStartAuction={handleStartAuction}
              onFinalizeAuction={handleFinalizeAuction}
            />
          )}
          {roleTab === 'buyer' && (
            <BuyerDaoPanel
              state={demoState}
              nowSec={nowSec}
              busy={busy}
              onVerify={handleVerify}
              onSettle={handleSettle}
            />
          )}
          {roleTab === 'financier' && (
            <FinancierPanel
              state={demoState}
              nowSec={nowSec}
              activeActorAddress={activeActor.address}
              busy={busy}
              onPlaceBid={handlePlaceBid}
              onReportDefault={handleReportDefault}
              onFastForwardDefault={handleFastForward}
            />
          )}
        </div>

        {/* Live Monad Testnet deployed contracts (Gate 2 proof) */}
        {DEPLOYED_CONTRACTS.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2 rounded-2xl border border-emerald-400/20 bg-emerald-400/[0.04] px-4 py-2.5 text-[11px]">
            <span className="font-semibold uppercase tracking-wide text-emerald-300">
              Monad Testnet Canlı Kontratlar
            </span>
            {DEPLOYED_CONTRACTS.map((contract) => (
              <a
                key={contract.name}
                href={contract.explorerUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-black/30 px-2.5 py-1 font-mono text-zinc-200 transition hover:border-emerald-400/50 hover:text-white"
              >
                <span className="text-zinc-400">{contract.name}:</span>
                <span>{shortHash(contract.address)}</span>
                <ExternalLink className="h-3 w-3 text-emerald-300" />
              </a>
            ))}
          </div>
        )}

        {/* Honest footer (Gate 3) */}
        <footer className="mt-6 rounded-2xl border border-white/[0.08] bg-white/[0.02] px-4 py-3 text-[11px] leading-relaxed text-zinc-500">
          <span className="font-semibold text-zinc-300">Dürüst kapsam (Gate 3):</span> Snapshot TWAB,
          MVP&apos;de yönetici/oracle tarafından beslenen bir girdidir; otomatik Safe/ZK TWAB kanıtı
          V2 kapsamındadır. Testnet demosunda <span className="font-mono text-zinc-300">gracePeriod = 30s</span>;
          mainnet değeri <span className="font-mono text-zinc-300">7 days</span> olarak ayarlanacaktır.
          Rol panelleri simülasyondur. Cüzdan bölümündeki fatura sayısı ve ek süre Monad Testnet üzerinden okunur.
        </footer>
      </div>

      {/* Floating telemetry feed */}
      {demoState.telemetry.length > 0 && (
        <aside
          aria-label="Monad işlem telemetrisi"
          className="fixed bottom-4 right-4 z-50 w-[min(380px,calc(100vw-2rem))] space-y-2"
        >
          {demoState.telemetry.slice(0, 4).map((tx) => (
            <div
              key={tx.id}
              className={`rounded-xl border bg-[#0B0B16]/95 p-3 shadow-2xl backdrop-blur ${
                tx.status === 'Finalized'
                  ? 'border-emerald-400/40'
                  : 'border-red-500/50'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 text-xs font-bold ${
                    tx.status === 'Finalized' ? 'text-emerald-300' : 'text-red-300'
                  }`}
                >
                  {tx.status === 'Finalized' ? (
                    <CheckCircle2 className="h-4 w-4" />
                  ) : (
                    <XCircle className="h-4 w-4" />
                  )}
                  {tx.status}
                  <span className="font-mono font-medium tabular-nums text-zinc-300">
                    ~{tx.finalityMs}ms
                  </span>
                </span>
                <span className="font-mono text-[11px] text-zinc-500">{tx.action}</span>
              </div>
              <p className="mt-1.5 text-[12px] leading-relaxed text-zinc-200">{tx.summary}</p>
              <a
                href={tx.explorerUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-1.5 inline-flex items-center gap-1 font-mono text-[11px] text-[#B9AEFF] hover:text-white"
              >
                Explorer&apos;da Gör
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          ))}
        </aside>
      )}
    </main>
  );
}
