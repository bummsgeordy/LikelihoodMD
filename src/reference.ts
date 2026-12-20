import {
  ArrowDown, ArrowRight, BookOpen, Calculator, ChartNoAxesColumn, Grid2x2,
  ListOrdered, MoveHorizontal, MoveVertical, Stethoscope, createIcons,
} from "lucide";

createIcons({
  icons: {
    ArrowDown, ArrowRight, BookOpen, Calculator, ChartNoAxesColumn, Grid2x2,
    ListOrdered, MoveHorizontal, MoveVertical, Stethoscope,
  },
  nameAttr: "data-icon",
  attrs: { "aria-hidden": "true", width: "19", height: "19" },
});
