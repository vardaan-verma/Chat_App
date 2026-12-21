import { useCallback, useRef, useState } from "react";

interface UseSwipeToReplyOptions {
  enabled?: boolean;
  thresholdPx?: number;
  maxSwipePx?: number;
  onReplyTrigger: () => void;
  onHorizontalSwipeStart?: () => void;
}

type SwipeLock = "none" | "horizontal" | "vertical";

function shouldIgnoreTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return Boolean(
    target.closest("video, audio, input[type='range'], [data-no-swipe]"),
  );
}

/**
 * Lightweight touch gesture hook for WhatsApp-style swipe-right-to-reply.
 * Locks direction after 10px so vertical scrolling, media controls, and
 * long-press actions remain uninterrupted.
 */
export function useSwipeToReply({
  enabled = true,
  thresholdPx = 56,
  maxSwipePx = 84,
  onReplyTrigger,
  onHorizontalSwipeStart,
}: UseSwipeToReplyOptions) {
  const [swipeOffset, setSwipeOffset] = useState(0);
  const [isSwiping, setIsSwiping] = useState(false);

  const startXRef = useRef(0);
  const startYRef = useRef(0);
  const lockRef = useRef<SwipeLock>("none");
  const offsetRef = useRef(0);
  const vibratedRef = useRef(false);
  const activeRef = useRef(false);

  const resetSwipe = useCallback(() => {
    activeRef.current = false;
    lockRef.current = "none";
    offsetRef.current = 0;
    vibratedRef.current = false;
    setIsSwiping(false);
    setSwipeOffset(0);
  }, []);

  const handleSwipeTouchStart = useCallback(
    (e: React.TouchEvent) => {
      if (!enabled || e.touches.length !== 1 || shouldIgnoreTarget(e.target)) {
        activeRef.current = false;
        return;
      }
      const touch = e.touches[0];
      startXRef.current = touch.clientX;
      startYRef.current = touch.clientY;
      lockRef.current = "none";
      offsetRef.current = 0;
      vibratedRef.current = false;
      activeRef.current = true;
    },
    [enabled],
  );

  const handleSwipeTouchMove = useCallback(
    (e: React.TouchEvent) => {
      if (!activeRef.current || e.touches.length !== 1) return;
      const touch = e.touches[0];
      const dx = touch.clientX - startXRef.current;
      const dy = touch.clientY - startYRef.current;

      if (lockRef.current === "vertical") return;

      if (lockRef.current === "none") {
        const absX = Math.abs(dx);
        const absY = Math.abs(dy);
        if (absX < 10 && absY < 10) return;

        // Require clear rightward horizontal intent before activating swipe
        if (dx > 10 && absX > absY * 1.2) {
          lockRef.current = "horizontal";
          setIsSwiping(true);
          onHorizontalSwipeStart?.();
        } else {
          lockRef.current = "vertical";
          return;
        }
      }

      if (dx <= 0) {
        offsetRef.current = 0;
        setSwipeOffset(0);
        return;
      }

      const damped = Math.min(dx * 0.75, maxSwipePx);
      offsetRef.current = damped;
      setSwipeOffset(damped);

      if (damped >= thresholdPx && !vibratedRef.current) {
        vibratedRef.current = true;
        if (typeof navigator !== "undefined" && "vibrate" in navigator) {
          try {
            navigator.vibrate(12);
          } catch {
            // Ignore unsupported vibration calls
          }
        }
      }
    },
    [maxSwipePx, thresholdPx, onHorizontalSwipeStart],
  );

  const handleSwipeTouchEnd = useCallback(() => {
    if (!activeRef.current) return;
    const triggered =
      lockRef.current === "horizontal" && offsetRef.current >= thresholdPx;
    resetSwipe();
    if (triggered) {
      onReplyTrigger();
    }
  }, [thresholdPx, resetSwipe, onReplyTrigger]);

  const progress = Math.min(1, swipeOffset / thresholdPx);
  const thresholdReached = swipeOffset >= thresholdPx;

  return {
    swipeOffset,
    isSwiping,
    progress,
    thresholdReached,
    handleSwipeTouchStart,
    handleSwipeTouchMove,
    handleSwipeTouchEnd,
    handleSwipeTouchCancel: resetSwipe,
  };
}
