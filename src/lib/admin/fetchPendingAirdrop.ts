import { Connection, PublicKey } from "@solana/web3.js";
import { deserializeAirdropRecordV2 } from "@/lib/solana/deserialize";
import { AIRDROP_RECORD_V2_SIZE } from "@/lib/solana/types";
import { API_ENDPOINT } from "./constants";
import idl from "./idl.json";
import {
  computePendingAirdrop,
  type AirdroppedAmounts,
  type LeaderboardMiner,
  type PendingAirdrop,
} from "./pendingAirdrop";

// The leaderboard API returns 500s on larger pages; the airdrop bot uses 1000 too.
const PAGE_SIZE = 1000;

async function fetchAllMiners(): Promise<LeaderboardMiner[]> {
  const miners: LeaderboardMiner[] = [];
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const url = `${API_ENDPOINT}${API_ENDPOINT.includes("?") ? "&" : "?"}limit=${PAGE_SIZE}&offset=${offset}`;
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Leaderboard API returned ${response.status} at offset ${offset}`);
    }
    const page = (await response.json()) as { miners?: LeaderboardMiner[] };
    const rows = page.miners ?? [];
    miners.push(...rows);
    if (rows.length < PAGE_SIZE) return miners;
  }
}

async function fetchAirdroppedByEth(
  connection: Connection
): Promise<Map<string, AirdroppedAmounts>> {
  const accounts = await connection.getProgramAccounts(new PublicKey(idl.address), {
    filters: [{ dataSize: AIRDROP_RECORD_V2_SIZE }],
  });

  const byEth = new Map<string, AirdroppedAmounts>();
  for (const { account } of accounts) {
    const record = deserializeAirdropRecordV2(account.data);
    const eth = String.fromCharCode(...record.ethAddress).toLowerCase();
    byEth.set(eth, {
      xnm: record.xnmAirdropped,
      xblk: record.xblkAirdropped,
      xuni: record.xuniAirdropped,
    });
  }
  return byEth;
}

/**
 * What the airdrop bot's next run would send: every leaderboard wallet's
 * positive delta against its on-chain AirdropRecordV2, summed per token.
 */
export async function fetchPendingAirdrop(rpcUrl: string): Promise<PendingAirdrop> {
  const connection = new Connection(rpcUrl, "confirmed");
  const [miners, airdropped] = await Promise.all([
    fetchAllMiners(),
    fetchAirdroppedByEth(connection),
  ]);
  return computePendingAirdrop(miners, airdropped);
}
