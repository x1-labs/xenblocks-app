import { useState, useCallback, useEffect } from "react";
import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";
import { WalletProvider } from "@/components/admin/WalletProvider";
import { StatusTable } from "@/components/admin/StatusTable";
import { ProposalPanel } from "@/components/admin/ProposalPanel";
import { RunsTable } from "@/components/admin/RunsTable";
import { BotBalancesPanel } from "@/components/admin/BotBalancesPanel";
import { NavBar } from "@/components/NavBar";
import Footer from "@/components/Footer";
import { useMultisigMember } from "@/hooks/useMultisigMember";
import type { TokenDelta } from "@/lib/admin/fetchDeltas";
import type { GlobalStateV2 } from "@/lib/admin/fetchGlobalState";
import { fetchPendingAirdrop } from "@/lib/admin/fetchPendingAirdrop";
import type { PendingAirdrop } from "@/lib/admin/pendingAirdrop";
import { adminConfig } from "@/lib/admin/config";

function AdminContent() {
  const [deltas, setDeltas] = useState<TokenDelta[] | null>(null);
  const [globalState, setGlobalState] = useState<GlobalStateV2 | null>(null);
  const handleDeltasChange = useCallback((d: TokenDelta[]) => setDeltas(d), []);
  const handleGlobalStateChange = useCallback((s: GlobalStateV2) => setGlobalState(s), []);
  const { isMember } = useMultisigMember();

  // What the bot's next run would send, from every wallet's own record. Loaded
  // once here because both the balances panel and the proposal panel use it.
  const [pending, setPending] = useState<PendingAirdrop | null>(null);
  const [pendingError, setPendingError] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    fetchPendingAirdrop(adminConfig.rpcUrl)
      .then((result) => {
        if (!cancelled) setPending(result);
      })
      .catch((err: unknown) => {
        if (!cancelled)
          setPendingError(err instanceof Error ? err.message : "Failed to load pending airdrop");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <main className="min-h-screen flex flex-col justify-between mx-0">
      <NavBar />
      <div className="flex flex-content justify-center w-full">
        <div className="card mx-2 sm:mx-8 lg:mx-2 w-full max-w-screen-xl">
          <div className="card-body p-4 sm:p-6">
            <div className="card-title flex items-center justify-between">
              <h1 className="text-2xl">Airdrops</h1>
              <WalletMultiButton />
            </div>

            <div className="mt-4 space-y-4 sm:space-y-6">
              <StatusTable
                deltas={deltas}
                globalState={globalState}
                onDeltasChange={handleDeltasChange}
                onGlobalStateChange={handleGlobalStateChange}
              />

              <div className="grid grid-cols-1 gap-4 sm:gap-6 xl:grid-cols-2">
                <div className="space-y-4 sm:space-y-6">
                  <BotBalancesPanel pending={pending} pendingError={pendingError} />
                  {isMember && <ProposalPanel deltas={deltas} pending={pending} />}
                </div>
                <RunsTable />
              </div>
            </div>
          </div>
        </div>
      </div>

      <section className="flex-grow"></section>
      <Footer isLoading={false} />
    </main>
  );
}

export default function Admin() {
  return (
    <WalletProvider>
      <AdminContent />
    </WalletProvider>
  );
}
