"use client";

import { SceneFields } from "@/app/(main)/generate/components/scene-composer/components/scene-fields";
import Link from "next/link";
import { ArrowRight, LoaderCircle } from "lucide-react";
import { SidebarFooter } from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { walletEnabled } from "@/stores/wallet-store";
import type { useSceneComposer } from "@/app/(main)/generate/components/scene-composer/hooks/use-scene-composer";
export const SceneForm = ({ state }: { state: ReturnType<typeof useSceneComposer> }) => {
  const { onGenerate, generation, resultCount, settings, error, isGenerating } = state;
  return (
    <form
      className="scene-form"
      aria-label="Scene form"
      action={async () => {
        await (onGenerate ?? generation.handleGenerate)();
      }}
      onKeyDown={(event) => {
        if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
          event.preventDefault();
          event.currentTarget.requestSubmit();
        }
      }}
    >
      <SceneFields state={state} />
      <SidebarFooter className="scene-footer">
        {generation.wallet.selected && generation.activeCharacter?.characterSheet ? (
          <p className="inline-notice">
            AI Wallet beta only supports text. This character has a PDF.{" "}
            <button
              type="button"
              className="text-action underline"
              onClick={generation.wallet.switchToApiKey}
            >
              Switch to an API key
            </button>
          </p>
        ) : generation.wallet.selected &&
          !generation.wallet.connection &&
          !generation.wallet.busy ? (
          <p className="inline-notice">
            AI Wallet disconnected. Reconnect in AI settings or switch to an API key.
          </p>
        ) : (
          !generation.wallet.selected &&
          !settings.apiKey && (
            <p className="inline-notice">
              {walletEnabled
                ? "Connect AI Wallet or add an API key to start writing."
                : "Connect a provider to start writing."}{" "}
              <Link href="/settings/connections">
                Configure provider <ArrowRight size={14} />
              </Link>
            </p>
          )
        )}
        {error && (
          <p className="inline-error" role="alert">
            {error}
          </p>
        )}
        <Button
          type="submit"
          className="generate-action"
          disabled={
            isGenerating ||
            !generation.ready ||
            !Number.isInteger(resultCount) ||
            resultCount < 1 ||
            resultCount > 25
          }
        >
          {isGenerating ? (
            <>
              <LoaderCircle className="loading-icon" size={17} />
              Writing lines…
            </>
          ) : (
            <>
              Generate lines
              <ArrowRight size={17} />
            </>
          )}
        </Button>
        <p className="keyboard-hint">Ctrl / ⌘ + Enter to generate</p>
      </SidebarFooter>
    </form>
  );
};
