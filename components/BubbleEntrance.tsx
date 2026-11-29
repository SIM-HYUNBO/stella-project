"use client";

import { ReactNode, ReactElement, cloneElement, isValidElement, useEffect, useRef, useState } from "react";
import { bubbleEffect } from "@/lib/bubble-effects";
import { usePointCosmetics } from "./PointCosmetics";
import { EXTRA_BUBBLE_TEXTURES } from "@/lib/bubble-textures";
import styles from "./BubbleEntrance.module.css";

export default function BubbleEntrance({ effect, isMine, messageId, children, nickname = "", bare = false }: { nickname?: string; bare?: boolean; effect?: string; isMine: boolean; messageId: string; children: ReactNode }) {
  const cosmetics = usePointCosmetics(nickname);
  const texture = !bare && cosmetics.bubble;
  const textureStyle = texture === "bubble-glass" ? { background: "linear-gradient(145deg,#ffffffd9,#d6effbaa)", color: "#334155", boxShadow: "inset 0 2px 0 #fff,0 4px 16px #7193b022", border: "1px solid #ffffffed" } : texture === "bubble-cloud" ? { background: "linear-gradient(#fff,#f1f8ff)", color: "#334155", boxShadow: "inset 0 -4px 7px #deedf766,0 4px 13px #7c9bb226" } : texture === "bubble-pudding" ? { background: "linear-gradient(165deg,#fff4c4,#ffe299)", color: "#705533", boxShadow: "inset 0 2px 0 #fff8de,0 4px 13px #d6b46425" } : texture ? EXTRA_BUBBLE_TEXTURES[texture] || null : null;
  const child = children as ReactElement<{ style?: React.CSSProperties }>;
  const content = textureStyle && isValidElement(child) ? cloneElement(child, { style: { ...child.props.style, ...textureStyle } }) : children;
  const selected = bubbleEffect(effect);
  const container = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<"waiting" | "playing" | "done">("waiting");
  const played = useRef(false);
  useEffect(() => {
    if (selected === "none" || played.current || !container.current) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { played.current = true; setPhase("done"); return; }
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        played.current = true; setPhase("playing"); observer.disconnect();
      }
    });
    observer.observe(container.current);
    return () => observer.disconnect();
  }, [selected, messageId]);
  if (selected === "none") return <>{content}</>;
  return <div ref={container} className={`${styles.entrance} ${isMine ? styles.own : ""} ${phase === "waiting" ? styles.waiting : phase === "playing" ? styles[selected] : ""}`}
    onAnimationEnd={event => { if (event.target === event.currentTarget) setPhase("done"); }}>
    {content}
  </div>;
}
