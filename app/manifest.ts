import type { MetadataRoute } from "next";
import { buildManifest } from "../src/lib/manifest.ts";

export default function manifest(): MetadataRoute.Manifest {
  return buildManifest();
}
