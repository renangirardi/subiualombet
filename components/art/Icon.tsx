import {
  ArrowLeft,
  Check,
  Crown,
  Dices,
  Ghost,
  ListOrdered,
  LogOut,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  Undo2,
  Users,
} from "lucide-react";
import { sizing } from "@/styles/tokens";
import styles from "./Icon.module.css";

// Named by what each one means in the app. Only icons in use are listed.
const ICONS = {
  add: Plus,
  back: ArrowLeft,
  board: ListOrdered,
  captain: Crown,
  correct: Pencil,
  death: Ghost,
  draw: Dices,
  names: Users,
  pick: Check,
  remove: Trash2,
  resume: RefreshCw,
  signOut: LogOut,
  undo: Undo2,
};

export type IconName = keyof typeof ICONS;

/**
 * An icon that goes beside a visible label: decorative, so hidden from assistive
 * technology, and drawn in the color of the text around it. The only file that
 * imports the icon package (.dependency-cruiser.cjs).
 */
export function Icon({ name }: { name: IconName }) {
  const Drawing = ICONS[name];
  return (
    <Drawing
      className={styles.icon}
      size={sizing.icon}
      aria-hidden="true"
      focusable="false"
    />
  );
}
