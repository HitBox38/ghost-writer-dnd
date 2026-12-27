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

interface WalletStore {
  selected: boolean;
  busy: boolean;
  connection: ConnectedState | null;
  error: string | null;
  install: WalletRoute | null;
  restore: () => void;
  connect: () => Promise<void>;
  openApp: () => Promise<void>;
  disconnect: () => Promise<void>;
  switchToApiKey: () => void;
}

// Keep only the choice of connection in this tab. The wallet owns its credentials.
const remember = (selected: boolean) => {
  try {
    if (selected) sessionStorage.setItem(selectionKey, "1");
    else sessionStorage.removeItem(selectionKey);
  } catch {
    // Private browsing may limit the choice to this page load.
  }
};

export const useWalletStore = create<WalletStore>((set, get) => {
  let client: AiConnect | undefined;
  let selectionVersion = 0;
  const sync = (state: ConnectionState) => {
    if (!client) return;
    if (state.status === "connected" && !state.account) {
      set({ connection: state, error: null, install: null });
    } else if (state.status === "noWallet" || state.status === "connected") {
      // A browser sign-in is not a wallet, even when the SDK reports it as connected.
      set({ connection: null, error: null, install: client.walletRoute });
    } else {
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
      if (!restore && (state.status === "disconnected" || state.status === "error"))
        await client.connect();
      sync(client.state);
      // Don't undo a provider change made while the wallet asked for approval.
      if (get().connection && !restore && version === selectionVersion) {
        remember(true);
        set({ selected: true });
      }
    } catch {
      set({ error: "Couldn't reach AI Wallet. Reload this page and try again." });
    } finally {
      set({ busy: false });
    }
  };
  const switchToApiKey = () => {
    selectionVersion++;
    remember(false);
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
        if (!sessionStorage.getItem(selectionKey)) return;
      } catch {
        return;
      }
      set({ selected: true });
      void connect(true);
    },
    connect: () => connect(false),
    openApp: async () => {
      if (!client) return;
      try {
        await client.handOverToApp();
        if (client.localAccess === "denied")
          set({ error: "Allow local network access in your browser to connect to TensorPass." });
      } catch {
        set({ error: "Couldn't open TensorPass. Open Ghost Writer in the app and try again." });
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
