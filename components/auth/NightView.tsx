import type { ReactNode } from "react";
import { CemeteryScene } from "@/components/art/CemeteryScene";
import styles from "./authViews.module.css";

/**
 * The look of `/` around any content: the column under the moon, over the hill,
 * with the drawing at the foot. `wide` is for content that uses more than one
 * column's width.
 */
export function NightView(props: { children: ReactNode; wide?: boolean }) {
  const { children, wide = false } = props;
  return (
    <main className={wide ? `${styles.view} ${styles.wide}` : styles.view}>
      {children}
      <CemeteryScene />
    </main>
  );
}
