"use client";

import { LoaderCircle, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useWalletStore, walletEnabled } from "@/stores/wallet-store";

export const WalletConnection = ({ showError = true }: { showError?: boolean }) => {
  const { selected, connection, busy, error, install, ...actions } = useWalletStore();
  if (!walletEnabled) return null;
  return (
    <section className="wallet-connection" aria-label="AI Wallet beta">
      <div className="wallet-info">
        <h3>
          <Wallet size={17} aria-hidden="true" />
          AI Wallet <span className="ai-engine-badge">Beta</span>
        </h3>
        <div role="status">
          {connection ? (
            <p>
              <strong>
                {selected ? "In use" : "Connected"} · {connection.providerName}
              </strong>
              <br />
              {connection.model || "Model chosen by AI Wallet"}
            </p>
          ) : install ? (
            <p>
              {install.kind === "install"
                ? "AI Wallet wasn't found. Install the extension, then reload this page."
                : install.kind === "androidApp"
                  ? "Connect through the TensorPass app on this device."
                  : "Enable AI Wallet in Safari. Characters stay in the browser where you created them."}
            </p>
          ) : (
            <p>
              Send character text and scene details to your chosen AI account. Its terms, limits and
              charges apply. PDFs require an API key.
            </p>
          )}
        </div>
        {showError && error && (
          <p className="inline-error" role="alert">
            {error}
          </p>
        )}
      </div>
      <div className="provider-actions">
        {busy ? (
          <Button type="button" variant="outline" disabled>
            <LoaderCircle className="loading-icon" size={16} />
            Please wait…
          </Button>
        ) : (
          <>
            {install ? (
              install.kind === "androidApp" ? (
                <Button type="button" variant="outline" onClick={actions.openApp}>
                  Open TensorPass
                </Button>
              ) : (
                <a
                  className="wallet-install"
                  href={install.kind === "install" ? install.url : "https://tensorpass.app/wallet"}
                  target="_blank"
                  rel="noreferrer"
                >
                  Get AI Wallet
                </a>
              )
            ) : (
              (!selected || !connection) && (
                <Button type="button" variant="outline" onClick={actions.connect}>
                  {connection
                    ? "Use AI Wallet"
                    : selected
                      ? "Reconnect AI Wallet"
                      : "Connect with AI Wallet"}
                </Button>
              )
            )}
            {selected && (
              <Button type="button" variant="outline" onClick={actions.switchToApiKey}>
                Use an API key
              </Button>
            )}
            {connection && (
              <Button type="button" variant="ghost" onClick={actions.disconnect}>
                Disconnect
              </Button>
            )}
          </>
        )}
      </div>
    </section>
  );
};
