import { ArrowRight, ChevronRight, ExternalLink, Layers, createIcons } from "lucide";
import { registerOffline } from "./registerOffline";

createIcons({
  icons: { ArrowRight, ChevronRight, ExternalLink, Layers },
  nameAttr: "data-icon",
  attrs: { "aria-hidden": "true", width: "20", height: "20" },
});
registerOffline("./sw.js");
