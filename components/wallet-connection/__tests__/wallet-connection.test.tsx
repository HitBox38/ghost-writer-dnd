import { webcrypto } from "node:crypto";
import type { ConnectedState, ConnectionState, WalletRoute } from "@tensorpass/aiconnect";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { characterFixture } from "@/tests/fixtures/characters";
import { generateWithWallet } from "@/lib/wallet/generate";

const connected = (): ConnectedState => ({
  status: "connected",
  providerName: "OpenRouter",
  session: { providerId: "aiwallet", model: "", chat: vi.fn() },
});

const createSdk = () => {
  let onChange: ((state: ConnectionState) => void) | undefined;
  const mock = {
    state: { status: "disconnected" } as ConnectionState,
    walletRoute: {
      kind: "install",
      browser: "other",
      url: "https://tensorpass.app/wallet",
    } as WalletRoute,
    subscribe: vi.fn((listener: (state: ConnectionState) => void) => {
      onChange = listener;
    }),
    emit(state: ConnectionState) {
      this.state = state;
      onChange?.(state);
    },
    connect: vi.fn(async (): Promise<void> => mock.emit(connected())),
    disconnect: vi.fn(async (): Promise<void> => mock.emit({ status: "disconnected" })),
    settledState: vi.fn(async (): Promise<ConnectionState> => mock.state),
    localAccess: "granted",
    handOverToApp: vi.fn(),
  };
  return mock;
};
let sdk: ReturnType<typeof createSdk>;
vi.mock("@tensorpass/aiconnect", () => ({
  AiConnect: class {
    constructor() {
      return sdk;
    }
  },
}));

const loadPage = async () => {
  vi.resetModules();
  sdk = createSdk();
  const { useWalletStore } = await import("@/stores/wallet-store");
  const { WalletConnection } = await import("@/components/wallet-connection");
  return { useWalletStore, WalletConnection };
};

beforeEach(() => {
  sessionStorage.clear();
  vi.stubGlobal("crypto", webcrypto);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it("keeps provider selection separate from wallet authorization and restores only the tab choice", async () => {
  const { useWalletStore, WalletConnection } = await loadPage();
  const user = userEvent.setup();
  render(<WalletConnection />);
  await user.click(screen.getByText("Connect with AI Wallet"));
  expect(await screen.findByText("In use · OpenRouter")).toBeVisible();
  act(() => useWalletStore.setState({ selected: false, connection: null }));
  act(() => useWalletStore.getState().restore());
  await waitFor(() => expect(useWalletStore.getState().busy).toBe(false));
  expect(screen.getByText("In use · OpenRouter")).toBeVisible();
  await user.click(screen.getByText("Use an API key"));
  expect(screen.getByText("Connected · OpenRouter")).toBeVisible();
  expect(sessionStorage.length).toBe(0);
  await user.click(screen.getByText("Use AI Wallet"));
  await user.click(screen.getByText("Disconnect"));
  expect(await screen.findByText("Connect with AI Wallet")).toBeVisible();
  expect(useWalletStore.getState().connection).toBeNull();
});

it("keeps the API key selected after a declined connection", async () => {
  const { useWalletStore, WalletConnection } = await loadPage();
  sdk.connect.mockImplementationOnce(async () => {
    sdk.state = { status: "error", reason: "declined", message: "sensitive" };
  });
  render(<WalletConnection />);
  await userEvent.click(screen.getByText("Connect with AI Wallet"));
  expect(await screen.findByRole("alert")).toHaveTextContent("Connection declined");
  expect(useWalletStore.getState().selected).toBe(false);
});

it("offers installation instead of accepting a web credential", async () => {
  const { useWalletStore, WalletConnection } = await loadPage();
  sdk.state = { ...connected(), account: "openrouter" };
  render(<WalletConnection />);
  await userEvent.click(screen.getByText("Connect with AI Wallet"));
  expect(await screen.findByRole("link")).toHaveTextContent("Get AI Wallet");
  expect(useWalletStore.getState().connection).toBeNull();
});

const startAndroid = async () => {
  const { useWalletStore, WalletConnection } = await loadPage();
  sdk.walletRoute = { kind: "androidApp" };
  sdk.state = { status: "noWallet" };
  const { unmount } = render(<WalletConnection />);
  const user = userEvent.setup();
  await user.click(screen.getByText("Connect with AI Wallet"));
  const open = await screen.findByText("Open TensorPass");
  return { useWalletStore, unmount, handOver: () => user.click(open) };
};

it("selects the Android wallet only when the app returns connected", async () => {
  const { useWalletStore, handOver } = await startAndroid();
  sdk.localAccess = "unknown";
  await handOver();
  expect(sdk.handOverToApp).toHaveBeenCalledOnce();
  expect(useWalletStore.getState().selected).toBe(false);
  act(() => sdk.emit(connected()));
  expect(screen.getByText("In use · OpenRouter")).toBeVisible();
  expect(sessionStorage.getItem("ghost-writer:ai-wallet")).toBe("1");
  expect(sessionStorage.length).toBe(1);
});

it("resumes a pending Android handover on a fresh page without selecting it early", async () => {
  const { handOver, unmount } = await startAndroid();
  await handOver();
  unmount();
  const { useWalletStore, WalletConnection } = await loadPage();
  sdk.state = { status: "noWallet" };
  sdk.walletRoute = { kind: "androidApp" };
  render(<WalletConnection />);
  act(() => useWalletStore.getState().restore());
  await waitFor(() => expect(useWalletStore.getState().busy).toBe(false));
  expect(sdk.subscribe).toHaveBeenCalledOnce();
  expect(useWalletStore.getState().selected).toBe(false);
  act(() => sdk.emit(connected()));
  expect(screen.getByText("In use · OpenRouter")).toBeVisible();
  expect(sessionStorage.getItem("ghost-writer:ai-wallet")).toBe("1");
});

it("honors an API key switch made before the Android wallet responds", async () => {
  const { useWalletStore, handOver } = await startAndroid();
  await handOver();
  act(() => useWalletStore.getState().switchToApiKey());
  act(() => sdk.emit(connected()));
  expect(screen.getByText("Connected · OpenRouter")).toBeVisible();
  expect(sessionStorage.length).toBe(0);
});

it("explains a denied Android handover", async () => {
  const { handOver } = await startAndroid();
  sdk.localAccess = "denied";
  await handOver();
  expect(await screen.findByRole("alert")).toHaveTextContent("local network access");
  expect(sessionStorage.length).toBe(0);
});

it("does not keep a failed handover pending", async () => {
  const { handOver } = await startAndroid();
  sdk.handOverToApp.mockRejectedValueOnce(new Error("handover failed"));
  await handOver();
  expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't open TensorPass");
  expect(sessionStorage.length).toBe(0);
});

it.each(["crypto", "sessionStorage"])(
  "explains when %s is unavailable for Android handover",
  async (feature) => {
    const { handOver } = await startAndroid();
    const storage = sessionStorage;
    vi.stubGlobal(feature, undefined);
    await handOver();
    expect(await screen.findByRole("alert")).toHaveTextContent("HTTPS");
    expect(sdk.handOverToApp).not.toHaveBeenCalled();
    expect(storage.length).toBe(0);
  },
);

it.each([{ code: "site_not_connected" }, { code: "no_account" }, { status: 401 }])(
  "requires fresh wallet approval after a chat rejects with %o and no link event",
  async (failure) => {
    const { useWalletStore, WalletConnection } = await loadPage();
    const user = userEvent.setup();
    render(<WalletConnection />);
    await user.click(screen.getByText("Connect with AI Wallet"));
    const { connection, invalidateConnection } = useWalletStore.getState();
    vi.mocked(connection!.session.chat).mockRejectedValueOnce(failure);
    await act(async () => {
      await expect(
        generateWithWallet(connection, characterFixture, "mockery", 1, "", invalidateConnection),
      ).rejects.toThrow(/reconnect/i);
    });
    expect(sdk.state).toBe(connection);
    expect(useWalletStore.getState().connection).toBeNull();
    expect(screen.getByRole("alert")).toHaveTextContent(/reconnect/i);
    await user.click(screen.getByRole("button", { name: "Reconnect AI Wallet" }));
    expect(sdk.connect).toHaveBeenCalledTimes(2);
    expect(screen.getByText("In use · OpenRouter")).toBeVisible();
    act(() => {
      expect(invalidateConnection(connection!, "Late failure")).toBe(false);
    });
    expect(screen.queryByRole("alert")).toBeNull();
    expect(useWalletStore.getState().connection).toBe(sdk.state);
  },
);

it("ignores a remembered wallet and never starts the SDK when the beta is disabled", async () => {
  vi.stubEnv("NEXT_PUBLIC_AI_WALLET_BETA", "false");
  const { useWalletStore } = await loadPage();
  sessionStorage.setItem("ghost-writer:ai-wallet", "1");
  useWalletStore.getState().restore();
  await useWalletStore.getState().connect();
  expect(useWalletStore.getState().selected).toBe(false);
  expect(sdk.settledState).not.toHaveBeenCalled();
});
