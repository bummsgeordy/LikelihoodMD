import { expect, test } from "vitest";
import { installGuide } from "./installGuide";

test.each([
  ["iPhone Version/18 Mobile Safari/604", 5, "safariIOS"],
  ["Macintosh Version/18 Safari/605", 5, "safariIOS"],
  ["iPad CriOS/134 Safari/605", 5, "chromeIOS"],
  ["iPhone FxiOS/125 Safari/605", 5, "other"],
  ["Macintosh Version/18 Safari/605", 0, "safariMac"],
  ["Android Chrome/135 Mobile Safari/537", 5, "chromeAndroid"],
  ["Android Firefox/132", 5, "firefoxAndroid"],
  ["Android; wv Chrome/134", 5, "other"],
  ["Windows Chrome/134 Safari/537 Edg/134", 0, "edge"],
  ["Windows Firefox/137", 0, "firefoxWindows"],
  ["Macintosh Chrome/134 Safari/537", 0, "chrome"],
  ["Linux Firefox/137", 0, "other"],
] as const)("Installationshilfe %s (%i Touchpunkte): %s", (agent, touches, expected) => {
  expect(installGuide(agent, touches)).toBe(expected);
});
