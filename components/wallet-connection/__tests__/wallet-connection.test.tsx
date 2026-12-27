import type { ConnectionState, WalletRoute } from "@tensorpass/aiconnect";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";
import { WalletConnection } from "@/components/wallet-connection";
import { useWalletStore } from "@/stores/wallet-store";

const { sdk } = vi.hoisted(() => ({
  sdk: {
    state: { status: "disconnected" } as ConnectionState,
    walletRoute: {
      kind: "install",
      browser: "other",
      url: "https://tensorpass.app/wallet",
    } as WalletRoute,
    subscribe: vi.fn(),
    connect: vi.fn(),
    disconnect: vi.fn(),
    settledState: vi.fn(),
    localAccess: "denied",
    handOverToApp: vi.fn(),
  },
}));
vi.mock("@tensorpass/aiconnect", () => ({
  AiConnect: class {
    constructor() {
      return sdk;
    }
  },
}));
const connected = {
  status: "connected",
  providerName: "OpenRouter",
  session: { providerId: "aiwallet", model: "", chat: vi.fn() },
} as const;

beforeEach(() => {
  useWalletStore.setState(useWalletStore.getInitialState());
  sessionStorage.clear();
  sdk.state = { status: "disconnected" };
  sdk.settledState.mockImplementation(async () => sdk.state);
  sdk.connect.mockImplementation(async () => {
    sdk.state = connected;
  });
  sdk.disconnect.mockImplementation(async () => {
    sdk.state = { status: "disconnected" };
    sdk.subscribe.mock.calls[0][0](sdk.state);
  });
});

it("keeps provider selection separate from wallet authorization and restores only the tab choice", async () => {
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
  sdk.connect.mockImplementationOnce(async () => {
    sdk.state = { status: "error", reason: "declined", message: "sensitive" };
  });
  render(<WalletConnection />);
  await userEvent.click(screen.getByText("Connect with AI Wallet"));
  expect(await screen.findByRole("alert")).toHaveTextContent("Connection declined");
  expect(useWalletStore.getState().selected).toBe(false);
});

it("offers installation instead of accepting a web credential", async () => {
  sdk.state = { ...connected, account: "openrouter" };
  render(<WalletConnection />);
  await userEvent.click(screen.getByText("Connect with AI Wallet"));
  expect(await screen.findByRole("link")).toHaveTextContent("Get AI Wallet");
  expect(useWalletStore.getState().connection).toBeNull();
});

it("explains a denied Android handover", async () => {
  sdk.walletRoute = { kind: "androidApp" };
  sdk.state = { status: "noWallet" };
  render(<WalletConnection />);
  const user = userEvent.setup();
  await user.click(screen.getByText("Connect with AI Wallet"));
  await user.click(await screen.findByText("Open TensorPass"));
  expect(await screen.findByRole("alert")).toHaveTextContent("local network access");
});

it("ignores a remembered wallet and never starts the SDK when the beta is disabled", async () => {
  vi.stubEnv("NEXT_PUBLIC_AI_WALLET_BETA", "false");
  vi.resetModules();
  try {
    const { useWalletStore: disabledStore } = await import("@/stores/wallet-store");
    sessionStorage.setItem("ghost-writer:ai-wallet", "1");
    sdk.settledState.mockClear();
    disabledStore.getState().restore();
    await disabledStore.getState().connect();
    expect(disabledStore.getState().selected).toBe(false);
    expect(sdk.settledState).not.toHaveBeenCalled();
  } finally {
    vi.unstubAllEnvs();
    vi.resetModules();
  }
});
