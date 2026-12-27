import type { ConnectedState } from "@tensorpass/aiconnect";
import { buildPromptText, parseResults } from "@/lib/ai-generator/helpers";
import type { CharacterProfile, GenerationType } from "@/lib/types";
import { requiresWalletReconnect, walletError } from "./errors";

export const generateWithWallet = async (
  connection: ConnectedState | null,
  character: CharacterProfile,
  type: GenerationType,
  count: number,
  context: string,
  onConnectionLost?: (connection: ConnectedState, message: string) => void,
) => {
  if (!connection || connection.account)
    throw new Error("Connect with AI Wallet to generate lines.");
  if (character.characterSheet) throw new Error("Use an API key for PDF character sheets.");
  const content = buildPromptText(character, type, count, context);
  const response = await connection.session
    .chat({
      messages: [{ role: "user", content }],
      signal: AbortSignal.timeout(120_000),
    })
    .catch((error: unknown) => {
      const message = walletError(error);
      if (requiresWalletReconnect(error)) onConnectionLost?.(connection, message);
      throw new Error(message);
    });
  if (response.finishReason !== "stop")
    throw new Error("AI Wallet couldn't finish the answer. Try a different prompt or fewer lines.");
  const results = parseResults(response.message.content);
  if (!results.length) throw new Error("AI Wallet returned no usable lines. Try generating again.");
  return results;
};
