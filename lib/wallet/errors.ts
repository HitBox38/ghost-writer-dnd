import type { WalletFailureCode } from "@tensorpass/aiconnect";

const limit =
  "AI Wallet reached a usage limit. Try later or choose another account in your wallet.";
const messages: Partial<Record<WalletFailureCode, string>> = {
  account_limit: limit,
  site_daily_limit: limit,
  plan_budget_spent: limit,
  account_no_credit: "This account is out of credits. Choose another account in AI Wallet.",
  wallet_locked: "Unlock AI Wallet and try again.",
  site_declined: "Connection declined. You can try again whenever you're ready.",
  wallet_window_closed: "The wallet closed before approval. Try connecting again.",
  site_not_connected: "Reconnect AI Wallet to generate lines.",
  no_account: "Add an account in AI Wallet, then reconnect.",
  account_signed_out: "Sign in again in AI Wallet, then retry.",
  account_key_invalid: "Check this account's API key in AI Wallet, then retry.",
  wallet_updated: "AI Wallet was updated. Reload this page to reconnect.",
  conversation_too_long: "Shorten your character details or scene and try again.",
};

type WalletFailure = { code?: WalletFailureCode; status?: number; reason?: string } | null;

export const requiresWalletReconnect = (error: unknown) => {
  const failure = error as WalletFailure;
  return (
    failure?.code === "site_not_connected" ||
    failure?.code === "no_account" ||
    (!failure?.code && failure?.status === 401)
  );
};

export const walletError = (error: unknown): string => {
  const failure = error as WalletFailure;
  if (failure?.code && Object.hasOwn(messages, failure.code)) return messages[failure.code]!;
  if (requiresWalletReconnect(failure)) return messages.site_not_connected!;
  if (failure?.status === 410) return messages.wallet_updated!;
  if (failure?.status === 429) return limit;
  if (failure?.reason === "declined") return messages.site_declined!;
  if (failure?.reason === "closed") return messages.wallet_window_closed!;
  return "AI Wallet couldn't complete the request. Check your wallet and try again.";
};
