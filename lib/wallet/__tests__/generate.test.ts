import { expect, it, vi } from "vitest";
import type { ConnectedState, ProviderSession } from "@tensorpass/aiconnect";
import { characterFixture } from "@/tests/fixtures/characters";
import { generateWithWallet } from "../generate";

const chat = vi.fn<ProviderSession["chat"]>();
const wallet: ConnectedState = {
  status: "connected",
  providerName: "Auto",
  session: { providerId: "aiwallet", model: "", chat },
};

it("sends one text prompt without portraits, saved lines, or key settings", async () => {
  chat.mockResolvedValueOnce({
    message: { role: "assistant", content: "- First line\n- Second line" },
    model: "model",
    finishReason: "stop",
  });
  const character = {
    ...characterFixture,
    portrait: "portrait-data",
    favorites: [{ id: "x", type: "mockery" as const, text: "private favorite", createdAt: 1 }],
  };
  const results = await generateWithWallet(wallet, character, "catchphrase", 2, "A duel");
  expect(results.map(({ text }) => text)).toEqual(["First line", "Second line"]);
  const [{ messages }] = chat.mock.calls[0];
  expect(messages).toEqual([{ role: "user", content: expect.stringContaining("A duel") }]);
  expect(messages[0].content).toContain("exactly 2 signature catchphrases");
  expect(JSON.stringify(messages)).not.toMatch(/portrait-data|private favorite|apiKey/);
});

it("refuses web sessions, disconnected wallets, and PDFs before dispatch", async () => {
  chat.mockClear();
  const web = { ...wallet, account: "openrouter" as const };
  for (const connection of [null, web]) {
    await expect(
      generateWithWallet(connection, characterFixture, "mockery", 1, ""),
    ).rejects.toThrow(/Connect/);
  }
  await expect(
    generateWithWallet(wallet, { ...characterFixture, characterSheet: "pdf" }, "mockery", 2, ""),
  ).rejects.toThrow(/PDF/);
  expect(chat).not.toHaveBeenCalled();
});

it.each([
  [{ status: 429 }, /limit/],
  [{ status: 410 }, /Reload this page/],
  [{ code: "wallet_locked" }, /Unlock/],
  [{ code: "account_no_credit" }, /credits/],
  [new Error("private provider payload"), /Check your wallet/],
] as const)("presents a safe error and never retries %o", async (problem, pattern) => {
  chat.mockClear().mockRejectedValueOnce(problem);
  await expect(generateWithWallet(wallet, characterFixture, "mockery", 1, "")).rejects.toThrow(
    pattern,
  );
  expect(chat).toHaveBeenCalledTimes(1);
});

it.each([
  ["account_signed_out", /Sign in again/],
  ["account_key_invalid", /API key/],
] as const)("keeps the wallet connected on a provider 401 with %s", async (code, guidance) => {
  const onConnectionLost = vi.fn();
  chat.mockRejectedValueOnce({ status: 401, code });
  await expect(
    generateWithWallet(wallet, characterFixture, "mockery", 1, "", onConnectionLost),
  ).rejects.toThrow(guidance);
  expect(onConnectionLost).not.toHaveBeenCalled();
});

it.each(["length", "stop"] as const)(
  "rejects incomplete or unformatted answers (%s)",
  async (finishReason) => {
    chat.mockResolvedValueOnce({
      message: { role: "assistant", content: finishReason === "length" ? "- partial" : "no lines" },
      model: "model",
      finishReason,
    });
    await expect(generateWithWallet(wallet, characterFixture, "mockery", 2, "")).rejects.toThrow(
      /AI Wallet/,
    );
  },
);
