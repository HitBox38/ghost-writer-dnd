import { useCharacterStore } from "@/stores/character-store";
import { useSettingsStore } from "@/stores/settings-store";
import { EMPTY_SESSION, useWorkspaceStore, type WritingSession } from "@/stores/workspace-store";
import { generateFlavorTextAction } from "@/app/(main)/generate/actions";
import { useWalletStore } from "@/stores/wallet-store";
import { generateWithWallet } from "@/lib/wallet/generate";
import { toast } from "sonner";
import { copyLine } from "@/lib/clipboard";
import type {
  AIProvider,
  GenerationResult,
  GenerationType,
  CharacterProfile,
  Settings,
} from "@/lib/types";
export const useGeneration = () => {
  const { characters, activeCharacterId, addFavorite, removeFavorite } = useCharacterStore();
  const { settings, updateSettings, setProvider } = useSettingsStore();
  const { sessions, updateSession } = useWorkspaceStore();
  const wallet = useWalletStore();
  const activeCharacter =
    characters.find((character) => character.id === activeCharacterId) ?? null;
  const session = (activeCharacterId && sessions[activeCharacterId]) || EMPTY_SESSION;
  const ready =
    !wallet.busy &&
    (wallet.selected
      ? Boolean(wallet.connection && !activeCharacter?.characterSheet)
      : Boolean(settings.apiKey && settings.model));
  const patch = (updates: Partial<typeof session>) => {
    if (activeCharacterId) updateSession(activeCharacterId, updates);
  };
  const findFavorite = (result: GenerationResult) =>
    activeCharacter?.favorites.find(
      (favorite) =>
        favorite.text === result.text &&
        favorite.type === session.resultType &&
        (favorite.context || "") === session.resultContext,
    );
  const favorites = new Set(
    session.results.filter((result) => findFavorite(result)).map((result) => result.id),
  );
  const handleGenerate = async () => {
    if (!ready || wallet !== useWalletStore.getState()) return;
    await runGeneration(activeCharacter, session, settings, wallet);
  };
  const handleToggleFavorite = (result: GenerationResult) => {
    if (!activeCharacter) return;
    try {
      const favorite = findFavorite(result);
      if (favorite) removeFavorite(activeCharacter.id, favorite.id);
      else addFavorite(activeCharacter.id, result.text, session.resultType, session.resultContext);
    } catch {
      toast.error("Couldn't update saved lines. Your browser storage may be full.");
    }
  };
  return {
    ...session,
    favorites,
    settings,
    wallet,
    ready,
    activeCharacter,
    handleGenerate,
    handleToggleFavorite,
    handleCopy: copyLine,
    handleProviderChange: (provider: AIProvider) => setProvider(provider),
    handleKeyDown: (event: React.KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
        event.preventDefault();
        void handleGenerate();
      }
    },
    setGenerationType: (generationType: GenerationType) =>
      patch({
        generationType,
      }),
    setContext: (context: string) =>
      patch({
        context,
      }),
    setResultCount: (resultCount: number) =>
      patch({
        resultCount,
      }),
    updateSettings,
  };
};
const runGeneration = async (
  activeCharacter: CharacterProfile | null,
  session: WritingSession,
  settings: Settings,
  wallet: ReturnType<typeof useWalletStore.getState>,
) => {
  const { updateSession } = useWorkspaceStore.getState();
  if (
    !activeCharacter ||
    session.isGenerating ||
    useWorkspaceStore.getState().sessions[activeCharacter.id]?.isGenerating ||
    !Number.isInteger(session.resultCount) ||
    session.resultCount < 1 ||
    session.resultCount > 25
  )
    return;
  const id = activeCharacter.id;
  const { generationType, context, resultCount } = session;
  const requestId = crypto.randomUUID();
  let invalidatedWallet = false;
  const isCurrent = () =>
    useWorkspaceStore.getState().sessions[id]?.requestId === requestId &&
    useCharacterStore.getState().characters.some((character) => character.id === id);
  updateSession(id, {
    isGenerating: true,
    error: null,
    requestId,
  });
  try {
    const results = wallet.selected
      ? await generateWithWallet(
          wallet.connection,
          activeCharacter,
          generationType,
          resultCount,
          context,
          (connection, message) => {
            invalidatedWallet = wallet.invalidateConnection(connection, message);
          },
        )
      : await generateFlavorTextAction(
          activeCharacter,
          generationType,
          settings.provider,
          settings.model,
          settings.apiKey,
          settings.temperature,
          context,
          resultCount,
          settings.reasoningEffort ?? "provider-default",
        );
    // Resetting or replacing local data invalidates pending provider responses.
    if (isCurrent()) {
      updateSession(id, {
        results,
        resultType: generationType,
        resultContext: context,
      });
      toast.success(`Generated ${results.length} lines for ${activeCharacter.name}`);
    }
  } catch (error) {
    // Lost access is shown on the wallet and clears on reconnect, independent of the scene.
    if (!invalidatedWallet && isCurrent()) {
      const message =
        error instanceof Error ? error.message : "Couldn't generate lines. Please try again.";
      updateSession(id, {
        error: message,
      });
      toast.error(message);
    }
  } finally {
    if (isCurrent())
      updateSession(id, {
        isGenerating: false,
        requestId: null,
      });
  }
};
