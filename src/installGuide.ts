// Shared by TANTE PIAV and LikelihoodMD. Detection only preselects the instructions.
export const guides = {
  safariIOS: {
    label: "iPhone / iPad · Safari",
    steps: [
      "Tippe auf „Teilen“ (Quadrat mit Pfeil), gegebenenfalls zuerst auf „Mehr“.",
      "Wähle „Zu Home-Bildschirm hinzufügen“. Fehlt der Eintrag, suche unter „Aktionen bearbeiten“.",
      "Aktiviere „Als Web-App öffnen“, falls angezeigt, und tippe auf „Hinzufügen“.",
    ],
  },
  chromeIOS: {
    label: "iPhone / iPad · Chrome",
    steps: [
      "Tippe in Chrome neben der Adressleiste auf „Teilen“.",
      "Wähle „Zum Startbildschirm hinzufügen“ und bestätige. Fehlt die Option, öffne die Seite in Safari.",
    ],
  },
  chromeAndroid: {
    label: "Android · Chrome",
    steps: [
      "Öffne das Dreipunkt-Menü neben der Adressleiste.",
      "Wähle „Installieren und Verknüpfung erstellen“ oder „Zum Startbildschirm hinzufügen“.",
      "Tippe auf „Installieren“ und bestätige. Eine reine Verknüpfung öffnet eventuell nur den Browser.",
    ],
  },
  firefoxAndroid: {
    label: "Android · Firefox",
    steps: ["Öffne das Dreipunkt-Menü und tippe auf „Installieren“.", "Bestätige das Hinzufügen zum Startbildschirm."],
  },
  safariMac: {
    label: "Mac · Safari",
    steps: [
      "Öffne die Seite in Safari unter macOS Sonoma 14 oder neuer.",
      "Wähle „Ablage“ → „Zum Dock hinzufügen“ und bestätige mit „Hinzufügen“.",
    ],
  },
  chrome: {
    label: "Computer · Chrome",
    steps: [
      "Klicke auf das Installationssymbol in der Adressleiste oder öffne das Dreipunkt-Menü.",
      "Wähle im Menü „Streamen, speichern und teilen“ → „Seite als App installieren“ und bestätige.",
    ],
  },
  edge: {
    label: "Computer · Edge",
    steps: [
      "Klicke in Edge auf das Installationssymbol in der Adressleiste. Alternativ: Dreipunkt-Menü → gegebenenfalls „Weitere Tools“ → „Apps“.",
      "Wähle die Installation dieser Website als App und bestätige.",
    ],
  },
  firefoxWindows: {
    label: "Windows · Firefox",
    steps: [
      "Klicke auf die Web-Apps-Schaltfläche in der Adressleiste. Bestätige bei Bedarf das Anheften an die Taskleiste.",
      "Fehlt die Schaltfläche, öffne diese Seite in Edge oder Chrome.",
    ],
  },
  other: {
    label: "Anderer Browser",
    steps: [
      "Suche im Browsermenü nach „Installieren“ oder „Zum Startbildschirm hinzufügen“.",
      "Fehlt der Eintrag, öffne die Seite in Safari auf iPhone, iPad oder Mac, in Chrome auf Android oder in Chrome bzw. Edge am Computer.",
    ],
  },
};

export function installGuide(ua: string, touches: number): keyof typeof guides {
  if (/iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && touches > 1)) {
    if (/CriOS/.test(ua)) return "chromeIOS";
    return /Safari\//.test(ua) && !/FxiOS|EdgiOS|OPiOS/.test(ua) ? "safariIOS" : "other";
  }
  if (/Android/.test(ua)) {
    if (/Firefox\//.test(ua)) return "firefoxAndroid";
    return /Chrome\//.test(ua) && !/SamsungBrowser|EdgA|OPR|; wv/.test(ua) ? "chromeAndroid" : "other";
  }
  if (/Edg\//.test(ua)) return "edge";
  if (/Firefox\//.test(ua)) return /Windows/.test(ua) ? "firefoxWindows" : "other";
  if (/Chrome\//.test(ua) && !/OPR\//.test(ua)) return "chrome";
  if (/Macintosh/.test(ua) && /Safari\//.test(ua)) return "safariMac";
  return "other";
}
