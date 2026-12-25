import type { ReactNode } from "react";
import { CemeteryScene } from "@/components/art/CemeteryScene";
import styles from "./authViews.module.css";

/**
 * The look of `/` around any content: the column under the moon, over the hill,
 * with the drawing at the foot.
 */
export function NightView({ children }: { children: ReactNode }) {
  return (
    <main className={styles.view}>
      {children}
      <CemeteryScene />
    </main>
  );
}
