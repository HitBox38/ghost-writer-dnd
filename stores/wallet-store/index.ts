import type {
  AiConnect,
  ConnectedState,
  ConnectionState,
  WalletRoute,
} from "@tensorpass/aiconnect";
import { create } from "zustand";
import { walletError } from "@/lib/wallet/errors";

export const walletEnabled = process.env.NEXT_PUBLIC_AI_WALLET_BETA !== "false";
const selectionKey = "ghost-writer:ai-wallet";
const handoverKey = "ghost-writer:ai-wallet-handover";

interface WalletStore {
  selected: boolean;
  busy: boolean;
  connection: ConnectedState | null;
  error: string | null;
  install: WalletRoute | null;
  restore: () => void;
  connect: () => Promise<void>;
  openApp: () => Promise<void>;
  invalidateConnection: (connection: ConnectedState, message: string) => boolean;
  disconnect: () => Promise<void>;
  switchToApiKey: () => void;
}

// Keep only the choice of connection in this tab. The wallet owns its credentials.
const remember = (key: string, enabled: boolean) => {
  try {
    if (enabled) sessionStorage.setItem(key, "1");
    else sessionStorage.removeItem(key);
    return true;
  } catch {
    // Private browsing may limit the choice to this page load.
    return false;
  }
};

export const useWalletStore = create<WalletStore>((set, get) => {
  let client: AiConnect | undefined;
  let selectionVersion = 0;
  let pendingHandover: number | null = null;
  let needsReconnect = false;
  const clearHandover = () => {
    pendingHandover = null;
    remember(handoverKey, false);
  };
  const selectWallet = () => {
    remember(selectionKey, true);
    clearHandover();
    set({ selected: true });
  };
  const sync = (state: ConnectionState) => {
    if (!client) return;
    if (state.status === "connected" && !state.account) {
      needsReconnect = false;
      if (pendingHandover === selectionVersion) selectWallet();
      set({ connection: state, error: null, install: null });
    } else if (state.status === "noWallet" || state.status === "connected") {
      // A browser sign-in is not a wallet, even when the SDK reports it as connected.
      set({ connection: null, error: null, install: client.walletRoute });
    } else {
      if (state.status === "error") clearHandover();
      set({
        connection: null,
        install: null,
        error: state.status === "error" ? walletError(state) : null,
      });
    }
  };
  const connect = async (restore: boolean) => {
    if (!walletEnabled || get().busy) return;
    const version = selectionVersion;
    set({ busy: true, error: null });
    try {
      if (!client) {
        const { AiConnect } = await import("@tensorpass/aiconnect");
        // Wallet only. No site key, free answers, or web sign-in.
        client = new AiConnect();
        client.subscribe(sync);
      }
      const state = await client.settledState();
      if (
        !restore &&
        (needsReconnect || state.status === "disconnected" || state.status === "error")
      )
        await client.connect();
      sync(client.state);
      // Don't undo a provider change made while the wallet asked for approval.
      if (get().connection && !restore && version === selectionVersion) selectWallet();
    } catch {
      clearHandover();
      set({ error: "Couldn't reach AI Wallet. Reload this page and try again." });
    } finally {
      set({ busy: false });
    }
  };
  const switchToApiKey = () => {
    selectionVersion++;
    clearHandover();
    remember(selectionKey, false);
    set({ selected: false, error: null, install: null });
  };
  return {
    selected: false,
    busy: false,
    connection: null,
    error: null,
    install: null,
    restore: () => {
      if (!walletEnabled) return;
      try {
        const selected = sessionStorage.getItem(selectionKey) === "1";
        if (sessionStorage.getItem(handoverKey) === "1") pendingHandover = selectionVersion;
        if (!selected && pendingHandover === null) return;
        set({ selected });
      } catch {
        return;
      }
      void connect(true);
    },
    connect: () => connect(false),
    invalidateConnection: (connection, message) => {
      // A delayed chat failure must not invalidate a newer account.
      if (connection !== get().connection) return false;
      needsReconnect = true;
      set({ connection: null, error: message });
      return true;
    },
    openApp: async () => {
      if (!client || get().busy) return;
      // The SDK silently skips the Android intent if it cannot create a local session.
      if (
        !window.crypto?.subtle ||
        typeof WebSocket !== "function" ||
        !remember(handoverKey, true)
      ) {
        clearHandover();
        set({
          error: "Open Ghost Writer over HTTPS with browser storage enabled to use TensorPass.",
        });
        return;
      }
      pendingHandover = selectionVersion;
      set({ busy: true, error: null });
      try {
        await client.handOverToApp();
        if (pendingHandover === selectionVersion && client.localAccess === "denied") {
          clearHandover();
          set({ error: "Allow local network access in your browser to connect to TensorPass." });
        }
      } catch {
        if (pendingHandover !== selectionVersion) return;
        clearHandover();
        set({ error: "Couldn't open TensorPass. Open Ghost Writer in the app and try again." });
      } finally {
        set({ busy: false });
      }
    },
    disconnect: async () => {
      if (!client || !get().connection || get().busy) return;
      set({ busy: true });
      try {
        await client.disconnect();
        switchToApiKey();
      } catch {
        set({ error: "Couldn't disconnect. Remove this site in AI Wallet." });
      } finally {
        set({ busy: false });
      }
    },
    switchToApiKey,
  };
});
