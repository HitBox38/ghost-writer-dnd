import { expect, test } from "@playwright/test";
import type { WalletProvider } from "@tensorpass/aiconnect";
import { characterFixture } from "@/tests/fixtures/characters";

declare const recordChat: (input: string) => Promise<void>;

test("the published SDK connects, generates without a key, and follows wallet changes", async ({
  page,
}) => {
  const requests: string[] = [];
  const chats: string[] = [];
  page.on("request", (request) => {
    if (request.headers()["next-action"] || request.url().includes("tensorpass.app"))
      requests.push(request.url());
  });
  await page.exposeFunction("recordChat", (input: string) => chats.push(input));
  await page.addInitScript((character) => {
    localStorage.setItem("dnd-flavor-characters", JSON.stringify([character]));
    const wallet: WalletProvider = {
      isAIWallet: true,
      onLink: (listener) => {
        window.addEventListener("test:link", (event) => listener((event as CustomEvent).detail));
        return () => {};
      },
      request: async (method, params) => {
        if (method === "chat") {
          if (!sessionStorage.getItem("test:approved"))
            throw Object.assign(new Error("Site revoked"), { code: "site_not_connected" });
          await recordChat(JSON.stringify(params));
          return {
            finishReason: "stop",
            message: { role: "assistant", content: "- One more song, then we duel." },
            model: "test/model",
          };
        }
        if (method === "connect") sessionStorage.setItem("test:approved", "yes");
        if (method === "disconnect") sessionStorage.removeItem("test:approved");
        return sessionStorage.getItem("test:approved")
          ? { connected: true, providerName: "OpenRouter", model: "test/model" }
          : { connected: false };
      },
    };
    Object.assign(window, { aiwallet: wallet });
  }, characterFixture);
  await page.goto("/settings/connections");
  await page.getByRole("button", { name: "Connect with AI Wallet" }).click();
  await expect(page.getByText("In use · OpenRouter")).toBeVisible();
  await page.getByRole("link", { name: "Back to workspace" }).click();
  const generate = page.getByRole("button", { name: "Generate lines" });
  await expect(generate).toBeEnabled();
  await page.reload();
  await expect(generate).toBeEnabled();
  await page.getByText("AI settings", { exact: true }).click();
  await expect(page.getByText("test/model")).toBeVisible();
  await expect(page.getByRole("combobox", { name: "Model" })).toHaveCount(0);
  await page.getByLabel("What's happening?").fill("At the tavern");
  await generate.click();
  await expect(page.getByText("One more song, then we duel.")).toBeVisible();
  expect(chats).toHaveLength(1);
  expect(chats[0]).toContain("At the tavern");
  expect(chats[0]).toContain(characterFixture.name);
  // The extension can revoke approval without delivering an onLink notification.
  await page.evaluate(() => sessionStorage.removeItem("test:approved"));
  await generate.click();
  await expect(page.getByRole("button", { name: "Switch to an API key" })).toBeVisible();
  await expect(generate).toBeDisabled();
  const lostAccess = page.getByText("Reconnect AI Wallet to generate lines.", { exact: true });
  await expect(lostAccess).toBeVisible();
  await page.getByRole("button", { name: "Reconnect AI Wallet" }).click();
  await expect(generate).toBeEnabled();
  await expect(lostAccess).toHaveCount(0);
  expect(await page.evaluate(() => sessionStorage.getItem("test:approved"))).toBe("yes");
  expect(chats).toHaveLength(1);
  await page.evaluate(() =>
    window.dispatchEvent(
      new CustomEvent("test:link", {
        detail: { connected: true, providerName: "Auto" },
      }),
    ),
  );
  await expect(page.getByText("Model chosen by AI Wallet")).toBeVisible();
  await page.evaluate(() =>
    window.dispatchEvent(
      new CustomEvent("test:link", {
        detail: { connected: false },
      }),
    ),
  );
  await expect(generate).toBeDisabled();
  await page.getByRole("button", { name: "Reconnect AI Wallet" }).click();
  await expect(generate).toBeEnabled();
  await page.getByRole("button", { name: "Disconnect", exact: true }).click();
  await expect(generate).toBeDisabled();
  expect(requests).toEqual([]);
});

test("a missing wallet offers installation without a sign-in or free generation", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/settings/connections");
  await page.getByRole("button", { name: "Connect with AI Wallet" }).click();
  await expect(page.getByRole("link", { name: "Get AI Wallet" })).toBeVisible();
  await expect(page.getByText(/sign in with|free answers/i)).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
