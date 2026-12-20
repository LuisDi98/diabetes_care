"use client";

/** true si la persona pidió menos movimiento: entonces nada se anima. */
export function reducedMotion() {
  if (typeof window === "undefined") return true;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export const EASE = "out(4)";
