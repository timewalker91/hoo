import { HomeClient } from "../components/HomeClient.tsx";
import { liveModelOff } from "../src/lib/rate-limit.ts";

// Read the env at request time so the screenshot button follows the key and
// the LIVE_MODEL kill switch without a rebuild.
export const dynamic = "force-dynamic";

export default function Home() {
  const hasKey = Boolean(process.env.FIREWORKS_API_KEY) && !liveModelOff();
  return <HomeClient hasKey={hasKey} />;
}
