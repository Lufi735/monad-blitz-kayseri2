'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Deployment } from '@/lib/contracts';
import { useGracePeriod, useTotalInvoices } from '@/hooks/panels';
import { ExternalLink, RotateCcw, Wallet } from 'lucide-react';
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
import type { ActionResult, RoleTab, TrustInvoiceState } from './types';

const ROLE_LABEL: Record<RoleTab, string> = {
  supplier: 'Tedarikçi',
  buyer: 'Alıcı DAO',
  financier: 'Finansör',
};

const DEMO_STEPS = [
  '1. Mint & Dedup',
  '2. DAO Onay',
  '3. Açık Artırma',
  '4. Fonlama',
  '5. Ödeme',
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
    <GlassCard variant="cobalt" className="p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="heading-display flex items-center gap-2 text-base font-extrabold text-white">
            <Wallet className="h-4 w-4 text-[#cbe9fd]" /> Canlı Cüzdan (Monad Testnet #
            {MONAD_DEPLOYMENT.chainId})
          </p>
          <p className="mb-3 text-xs text-zinc-200" aria-live="polite">
        {invoices.isError || grace.isError ? 'Testnet verisi alınamadı' :
          invoices.data === undefined || grace.data === undefined ? 'Sözleşmeler okunuyor…' :
          `Toplam fatura ${invoices.data} · Temerrüt ek süresi ${grace.data} sn`}
        <button className="ml-3 underline" onClick={() => { void invoices.refetch(); void grace.refetch(); }}>Yenile</button>
          </p>
          <p className="mt-0.5 text-xs text-slate-200">
            {isConnected ? (
              <span className="font-mono">{address}</span>
            ) : (
              'Sözleşmeler testnet üzerinde canlı; write hook’lar bağlanana kadar Simülasyon modunda çalışır.'
            )}
          </p>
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
            <span className="rounded-full border border-emerald-400/45 bg-emerald-500/15 px-3 py-1 font-mono text-xs font-semibold text-emerald-200">
              Bağlı · #{MONAD_DEPLOYMENT.chainId}
            </span>
          )
        ) : (
          <Button
            size="sm"
            disabled={isPending || !injectedConnector}
            onClick={() => injectedConnector && connect({ connector: injectedConnector })}
          >
            {isPending ? 'Bağlanıyor…' : 'Cüzdanı Bağla'}
          </Button>
        )}
      </div>
    </GlassCard>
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
  const [dismissedToastIds, setDismissedToastIds] = useState<Record<string, boolean>>({});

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
      const actorForRole = demoState?.actors.find((a) => a.role === nextRole);
      if (actorForRole) setActiveActorId(actorForRole.id);
    },
    [demoState],
  );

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

  const roleCounts = useMemo(() => {
    if (!demoState) return undefined;
    return {
      supplier: demoState.invoices.filter((i) => i.supplier === activeActor?.address).length,
      buyer: demoState.invoices.filter(
        (i) => i.buyer === demoState.buyer.address && i.status === 'Pending',
      ).length,
      financier: demoState.auctions.filter((a) => a.status === 'Open').length,
    };
  }, [demoState, activeActor]);

  const toastItems: TxToastItem[] = useMemo(() => {
    if (!demoState) return [];
    return demoState.telemetry
      .filter((tx) => !dismissedToastIds[tx.id])
      .slice(0, 3)
      .map((tx) => ({
        id: tx.id,
        status: tx.status === 'Finalized' ? 'confirmed' : 'error',
        title:
          tx.status === 'Finalized'
            ? `${tx.action} · Simülasyon`
            : `${tx.action} Reddedildi · Simülasyon`,
        message: tx.summary,
        latencyMs: tx.finalityMs,
        actionTag: tx.action,
      }));
  }, [demoState, dismissedToastIds]);

  const currentStepIndex = completedSteps.findIndex((done) => !done);

  if (!mounted || !demoState || !activeActor) {
    return (
      <main className="aurora-bg flex min-h-screen items-center justify-center bg-[#04060d] text-sm font-semibold text-slate-300">
        TrustInvoice yükleniyor…
      </main>
    );
  }

  const busy = busyAction !== null;

  return (
    <>
      <AppShell
        activeRole={roleTab}
        onRoleChange={handleRoleChange}
        roleCounts={roleCounts}
        navbarProps={{
          chainId: MONAD_DEPLOYMENT.chainId,
          simulationMode: true,
          actionsSlot: (
            <div className="flex items-center gap-2">
              <Button
                variant={showWallet ? 'primary' : 'secondary'}
                size="sm"
                onClick={() => setShowWallet((v) => !v)}
                leftIcon={<Wallet className="h-3.5 w-3.5" />}
              >
                Cüzdan
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleReset}
                leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                className="border border-white/10 hover:border-red-400/50"
              >
                Sıfırla
              </Button>
            </div>
          ),
        }}
        footerNote={
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <strong className="font-bold text-white">Kapsam (Gate 3):</strong>
            <span>MVP: Snapshot TWAB</span>
            <span>·</span>
            <span className="font-mono text-[#cbe9fd]">
              gracePeriod: {MONAD_DEPLOYMENT.gracePeriodSeconds}s (Mainnet: 7 gün)
            </span>
            <span>·</span>
            <span>4 sözleşme Monad Testnet&apos;te canlı</span>
            <span>·</span>
            <span>V2: Otomatik Safe/ZK İspatı</span>
          </p>
        }
      >
        <div className="space-y-4">
          {showWallet && <WalletPanel contracts={contracts} />}

          {/* Structured 5-column Demo Actors Grid + Dotted Step Progress Bar */}
          <GlassCard className="space-y-3.5 p-4">
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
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
                    className={`flex flex-col justify-between rounded-xl px-3.5 py-2.5 text-left transition-all ${
                      selected
                        ? 'cobalt-pill text-white'
                        : 'border border-white/12 bg-black/30 text-slate-300 hover:border-[#3781fc]/50 hover:bg-white/[0.05] hover:text-white'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`font-mono text-[10px] font-bold uppercase tracking-wider ${
                          selected ? 'text-[#cbe9fd]' : 'text-slate-400'
                        }`}
                      >
                        {ROLE_LABEL[actor.role]}
                      </span>
                      {selected && (
                        <span
                          className="h-2 w-2 rounded-full bg-emerald-300 pulse-dot"
                          aria-hidden="true"
                        />
                      )}
                    </div>
                    <span className="mt-1 truncate text-xs font-bold text-white sm:text-sm">
                      {actor.label}
                    </span>
                    <span
                      className={`mt-1 font-mono text-[11px] font-semibold tabular-nums ${
                        selected ? 'text-[#cbe9fd]' : 'text-emerald-300/90'
                      }`}
                    >
                      {formatUsdc(actor.usdcBalance)}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Thin dotted 6-step demo progress */}
            <ol
              aria-label="90 saniyelik demo akışı"
              className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3"
            >
              {DEMO_STEPS.map((step, index) => {
                const done = completedSteps[index] ?? false;
                const current = index === currentStepIndex;
                return (
                  <li
                    key={step}
                    title={step}
                    className="inline-flex items-center gap-1.5 text-[11px] font-semibold"
                  >
                    <span
                      className={`inline-flex h-2.5 w-2.5 rounded-full transition-all ${
                        done
                          ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.75)]'
                          : current
                            ? 'bg-[#3781fc] shadow-[0_0_10px_rgba(55,129,252,0.9)] pulse-dot'
                            : 'bg-white/20'
                      }`}
                    />
                    <span
                      className={
                        done ? 'text-emerald-200' : current ? 'text-white' : 'text-slate-400'
                      }
                    >
                      {step}
                    </span>
                  </li>
                );
              })}
            </ol>
          </GlassCard>

          {/* Active Role Panel */}
          <div key={roleTab} className="panel-enter">
            {roleTab === 'supplier' && (
              <SupplierPanel
                contracts={contracts}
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
            <GlassCard className="flex flex-wrap items-center gap-2 px-4 py-3 text-[11px]">
              <span className="font-mono font-bold uppercase tracking-wider text-emerald-300">
                Monad Testnet Canlı Kontratlar
              </span>
              {DEPLOYED_CONTRACTS.map((contract) => (
                <a
                  key={contract.name}
                  href={contract.explorerUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-black/35 px-2.5 py-1 font-mono text-slate-200 transition hover:border-[#3781fc]/60 hover:text-white"
                >
                  <span className="text-slate-400">{contract.name}:</span>
                  <span>{shortHash(contract.address)}</span>
                  <ExternalLink className="h-3 w-3 text-emerald-300" />
                </a>
              ))}
            </GlassCard>
          )}
        </div>
      </AppShell>

      <TxToastContainer
        toasts={toastItems}
        onDismiss={(id) => setDismissedToastIds((prev) => ({ ...prev, [id]: true }))}
      />
    </>
  );
}
