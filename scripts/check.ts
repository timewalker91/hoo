/**
 * npm run check -- "<message>"
 * Reads a message with the Fireworks model, verifies its quotes against the
 * input, and prints the verified reading plus the time taken.
 * Never prints the API key. Never logs the message text (only the verified
 * quotes the model returned, which are shown as evidence to the user).
 */
import process from "node:process";
import { readMessage, MISSING_KEY_MESSAGE } from "../src/lib/read.ts";
import { verifyQuotes } from "../src/lib/quotes.ts";
import { loadEnvLocal } from "../src/lib/env.ts";

async function main() {
  const text = process.argv[2];
  if (!text) {
    console.error('Usage: npm run check -- "<message>"');
    process.exit(1);
  }

  loadEnvLocal();

  const result = await readMessage(text);
  if (!result.ok) {
    if (result.error.kind === "missing_key") {
      console.error(MISSING_KEY_MESSAGE);
    } else {
      console.error(`Could not read the message (${result.error.kind}): ${result.error.message}`);
    }
    process.exit(1);
  }

  const { kept, dropped } = verifyQuotes(text, result.reading.red_flags);
  const verified = {
    ...result.reading,
    red_flags: kept,
  };

  console.log(JSON.stringify(verified, null, 2));
  console.log(
    `\nQuotes: ${kept.length} verified, ${dropped.length} dropped (not found in the message).`,
  );
  console.log(`Time: ${result.ms} ms (attempts: ${result.attempts})`);
  console.log(`Model: ${result.model ?? "not reported"} via Fireworks Nexus`);
  const cost = result.usage?.cost;
  console.log(
    `Tokens: ${result.usage?.prompt_tokens ?? "?"} in, ${result.usage?.completion_tokens ?? "?"} out · cost: ${typeof cost === "number" ? `$${cost.toFixed(6)}` : "not reported"}`,
  );
}

main();
