import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));

export const PROFILE_DIR = path.join(here, ".profile");

export const launchOptions = {
  viewport: { width: 1280, height: 900 },
  locale: "en-US",
  timezoneId: Intl.DateTimeFormat().resolvedOptions().timeZone,
};
