import { HomeClient } from "../components/HomeClient.tsx";

// Read FIREWORKS_API_KEY at request time so the screenshot button can turn on
// as soon as the key is added to .env.local (no rebuild needed).
export const dynamic = "force-dynamic";

export default function Home() {
  const hasKey = Boolean(process.env.FIREWORKS_API_KEY);
  return <HomeClient hasKey={hasKey} />;
}
