import { convertApiAmountToTokenAmount } from "./format";

export type AirdropToken = "XNM" | "XBLK" | "XUNI";

/** One leaderboard row, as the API returns it with require_sol_address=true. */
export interface LeaderboardMiner {
  account: string;
  solAddress: string;
  xnm: string | number;
  xblk: string | number;
  xuni: string | number;
}

/** Cumulative amounts already airdropped to one ETH address, in 9-decimal base units. */
export interface AirdroppedAmounts {
  xnm: bigint;
  xblk: bigint;
  xuni: bigint;
}

export interface PendingAirdrop {
  /** What the bot's next run would send, per token, in 9-decimal base units. */
  byToken: Record<AirdropToken, bigint>;
  /** Wallets owed a positive amount of at least one token. */
  recipients: number;
}

/**
 * Sum what the airdrop bot would send on its next run.
 *
 * Mirrors calculateMultiTokenDeltas in xenblocks-airdrop: each wallet is owed
 * max(0, API total - airdropped), per token. A wallet already paid past its API
 * total is owed nothing, and the bot never claws tokens back, so that excess
 * must not offset what other wallets are owed. Subtracting the global
 * airdropped total from the eligible total nets the two, and understates what
 * the bot needs.
 */
export function computePendingAirdrop(
  miners: LeaderboardMiner[],
  airdropped: Map<string, AirdroppedAmounts>
): PendingAirdrop {
  const byToken: Record<AirdropToken, bigint> = { XNM: 0n, XBLK: 0n, XUNI: 0n };
  let recipients = 0;

  for (const miner of miners) {
    const paid = airdropped.get(miner.account.toLowerCase());
    const owed = {
      XNM: convertApiAmountToTokenAmount(String(miner.xnm || 0)) - (paid?.xnm ?? 0n),
      XBLK: convertApiAmountToTokenAmount(String(miner.xblk || 0)) - (paid?.xblk ?? 0n),
      XUNI: convertApiAmountToTokenAmount(String(miner.xuni || 0)) - (paid?.xuni ?? 0n),
    };

    let owedAny = false;
    for (const token of ["XNM", "XBLK", "XUNI"] as const) {
      if (owed[token] > 0n) {
        byToken[token] += owed[token];
        owedAny = true;
      }
    }
    if (owedAny) recipients++;
  }

  return { byToken, recipients };
}
