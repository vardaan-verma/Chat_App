"use client";

import { useEffect, useRef } from "react";
import { useTheme } from "next-themes";

const H = 135;
const LAKE_TOP = 78;
const ROAD_TOP = 107;
const SPEED = 0.3;

const BAYER = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

const clamp = (v: number, lo: number, hi: number) =>
  Math.max(lo, Math.min(hi, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const easeInOutCubic = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

type RGB = [number, number, number];

function lerpRGB(c1: RGB, c2: RGB, t: number): RGB {
  return [
    Math.round(lerp(c1[0], c2[0], t)),
    Math.round(lerp(c1[1], c2[1], t)),
    Math.round(lerp(c1[2], c2[2], t)),
  ];
}

function rgbStr(c: RGB, a = 1): string {
  return a >= 0.999
    ? `rgb(${c[0]},${c[1]},${c[2]})`
    : `rgba(${c[0]},${c[1]},${c[2]},${a.toFixed(3)})`;
}

function mixCol(dayRGB: RGB, nightRGB: RGB, p: number, a = 1): string {
  return rgbStr(lerpRGB(dayRGB, nightRGB, p), a);
}

function hash1(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

interface SceneBuffers {
  w: number;
  riderX: number;
  moonX: number;
  farPeaks: Float32Array;
  nearHills: Float32Array;
  clouds: Array<{ x: number; y: number; w: number; spd: number }>;
  stars: Array<{ x: number; y: number; phase: number; bright: boolean }>;
  pebbles: Array<{
    x: number;
    y: number;
    w: number;
    h: number;
    shade: number;
  }>;
}

function buildSceneBuffers(w: number): SceneBuffers {
  const farPeaks = new Float32Array(w);
  const nearHills = new Float32Array(w);
  for (let x = 0; x < w; x++) {
    const a = (x / 360) * Math.PI * 2;
    farPeaks[x] =
      20 +
      Math.sin(a * 2 + 0.4) * 8 +
      Math.sin(a * 5 - 1.1) * 5.5 +
      Math.abs(Math.cos(a * 3 + 0.8)) * 6.5 +
      Math.sin(a * 11) * 1.5;

    nearHills[x] =
      13 +
      Math.sin(a * 3 + 2.1) * 5.5 +
      Math.cos(a * 6 - 0.5) * 3.2 +
      Math.sin(a * 9 + 1.2) * 1.4;
  }

  const cloudCount = Math.max(4, Math.round(w / 95));
  const clouds = Array.from({ length: cloudCount }, (_, i) => ({
    x: Math.floor((i / cloudCount) * (w + 60)),
    y: 18 + Math.floor(hash1(i * 13 + 2) * 14),
    w: 42 + Math.floor(hash1(i * 13 + 5) * 18),
    spd: 0.06 + hash1(i * 13 + 9) * 0.035,
  }));

  const starCount = Math.max(40, Math.round(w * 0.12));
  const stars = Array.from({ length: starCount }, (_, i) => ({
    x: Math.floor(hash1(i * 3 + 1) * w),
    y: 12 + Math.floor(hash1(i * 3 + 2) * 48),
    phase: hash1(i * 3 + 3) * Math.PI * 2,
    bright: hash1(i * 5 + 7) > 0.65,
  }));

  const pebbleCount = Math.max(60, Math.round(w * 0.17));
  const pebbles = Array.from({ length: pebbleCount }, (_, i) => ({
    x: hash1(i * 7 + 1) * w,
    y: ROAD_TOP + 3 + Math.floor(hash1(i * 7 + 2) * (H - ROAD_TOP - 5)),
    w: hash1(i * 7 + 3) > 0.72 ? 3 : 2,
    h: hash1(i * 7 + 4) > 0.8 ? 2 : 1,
    shade: hash1(i * 7 + 5),
  }));

  return {
    w,
    riderX: Math.round(clamp(w * 0.18, 60, 220)),
    moonX: Math.round(w * 0.78),
    farPeaks,
    nearHills,
    clouds,
    stars,
    pebbles,
  };
}

export function PangongPixelFooter() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const { resolvedTheme } = useTheme();
  const stateRef = useRef({
    themeProgress: 0,
    targetProgress: 0,
    transitionStart: 0,
    transitionFrom: 0,
    transitionDuration: 900,
    scroll: 0,
    time: 0,
  });

  useEffect(() => {
    const syncTheme = () => {
      const el = document.documentElement;
      const bd = document.body;
      const isDark =
        resolvedTheme === "dark" ||
        el.getAttribute("data-theme") === "dark" ||
        el.classList.contains("dark") ||
        (bd != null &&
          (bd.classList.contains("dark") ||
            bd.classList.contains("dark-theme")));
      const s = stateRef.current;
      const nextTarget = isDark ? 1 : 0;
      if (s.targetProgress !== nextTarget) {
        s.transitionFrom = s.themeProgress;
        s.targetProgress = nextTarget;
        s.transitionStart = performance.now();
      }
    };

    syncTheme();
    const obs = new MutationObserver(syncTheme);
    obs.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme", "class"],
    });
    return () => obs.disconnect();
  }, [resolvedTheme]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    let scene = buildSceneBuffers(canvas.width || 640);

    const updateCanvasSize = () => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      // Match logical width to rendered aspect ratio so the full 0..135 height
      // (mountains, rider helmet, lake, road) is never cropped or zoomed in.
      const nextW = clamp(Math.round(H * (rect.width / rect.height)), 320, 1400);
      if (Math.abs(nextW - scene.w) >= 8) {
        canvas.width = nextW;
        canvas.height = H;
        ctx.imageSmoothingEnabled = false;
        scene = buildSceneBuffers(nextW);
      }
    };

    updateCanvasSize();
    const ro = new ResizeObserver(updateCanvasSize);
    ro.observe(canvas);
    ctx.imageSmoothingEnabled = false;

    const px = (x: number, y: number, w: number, h: number, col: string) => {
      ctx.fillStyle = col;
      ctx.fillRect(Math.floor(x), Math.floor(y), Math.floor(w), Math.floor(h));
    };

    const dustPuffs: Array<{
      x: number;
      y: number;
      vx: number;
      vy: number;
      size: number;
      life: number;
      maxLife: number;
    }> = [];

    const drawSky = (p: number) => {
      const W = scene.w;
      const state = stateRef.current;
      const twilight = Math.sin(p * Math.PI);

      // Tuned to InsureTalk --background (#F4F8FB light, #0B1220 dark)
      const dayTop: RGB = [244, 248, 251];
      const dayMid: RGB = [94, 168, 224];
      const dayHor: RGB = [168, 214, 242];

      const nightTop: RGB = [11, 18, 32];
      const nightMid: RGB = [22, 34, 62];
      const nightHor: RGB = [36, 54, 92];

      const duskTint: RGB = [214, 118, 96];

      for (let y = 0; y < LAKE_TOP; y++) {
        const ty = y / LAKE_TOP;
        const alpha = y < 32 ? clamp(y / 32, 0, 1) : 1;
        if (alpha <= 0.01) continue;

        const dCol =
          ty < 0.5
            ? lerpRGB(dayTop, dayMid, ty * 2)
            : lerpRGB(dayMid, dayHor, (ty - 0.5) * 2);
        const nCol =
          ty < 0.5
            ? lerpRGB(nightTop, nightMid, ty * 2)
            : lerpRGB(nightMid, nightHor, (ty - 0.5) * 2);

        let col = lerpRGB(dCol, nCol, p);
        if (twilight > 0.02 && ty > 0.35) {
          col = lerpRGB(col, duskTint, twilight * 0.4 * ((ty - 0.35) / 0.65));
        }

        if (y < 32) {
          for (let x = 0; x < W; x++) {
            const threshold = (BAYER[y & 3][x & 3] + 0.5) / 16;
            if (alpha >= threshold) {
              ctx.fillStyle = rgbStr(col, Math.min(1, alpha * 1.15));
              ctx.fillRect(x, y, 1, 1);
            }
          }
        } else {
          ctx.fillStyle = rgbStr(col, 1);
          ctx.fillRect(0, y, W, 1);
        }
      }

      const cloudAlpha = clamp(1 - p * 1.45, 0, 1);
      if (cloudAlpha > 0.02) {
        scene.clouds.forEach((c) => {
          const cx =
            (((c.x - state.scroll * c.spd) % (W + 76)) + (W + 76)) % (W + 76) -
            38;
          const mainCol = rgbStr([248, 251, 255], cloudAlpha * 0.92);
          const shadeCol = rgbStr([204, 224, 240], cloudAlpha * 0.85);
          px(cx + 6, c.y, c.w - 12, 4, mainCol);
          px(cx + 2, c.y + 3, c.w - 4, 5, mainCol);
          px(cx + 12, c.y - 3, Math.floor(c.w * 0.45), 4, mainCol);
          px(cx + 4, c.y + 7, c.w - 8, 3, shadeCol);
        });
      }

      const starAlpha = clamp((p - 0.25) / 0.75, 0, 1);
      if (starAlpha > 0.02) {
        scene.stars.forEach((s) => {
          if (s.y < 18 && BAYER[s.y & 3][s.x & 3] / 16 > starAlpha) return;
          const tw = 0.65 + 0.35 * Math.sin(state.time * 0.04 + s.phase);
          const a = starAlpha * tw;
          px(
            s.x,
            s.y,
            1,
            1,
            s.bright
              ? rgbStr([236, 244, 255], a)
              : rgbStr([155, 180, 225], a * 0.8)
          );
        });

        const mx = scene.moonX;
        const my = 32;
        const mr = 7;
        for (let dy = -12; dy <= 12; dy++) {
          for (let dx = -12; dx <= 12; dx++) {
            const d = Math.hypot(dx, dy);
            if (d <= 12 && d > mr - 1) {
              const ha = (1 - (d - (mr - 1)) / 6) * 0.15 * starAlpha;
              if (ha > 0.01) {
                px(mx + dx, my + dy, 1, 1, rgbStr([180, 212, 255], ha));
              }
            }
          }
        }
        for (let dy = -mr; dy <= mr; dy++) {
          for (let dx = -mr; dx <= mr; dx++) {
            const d1 = Math.hypot(dx, dy);
            const d2 = Math.hypot(dx - 3.2, dy + 1.3);
            if (d1 <= mr && d2 > mr - 1.1) {
              px(mx + dx, my + dy, 1, 1, rgbStr([244, 248, 255], starAlpha));
            }
          }
        }
      }
    };

    const drawMountains = (p: number) => {
      const W = scene.w;
      const state = stateRef.current;
      const farOff = Math.floor(state.scroll * 0.12);
      const nearOff = Math.floor(state.scroll * 0.28);

      const cFarRock = mixCol([118, 128, 146], [24, 34, 58], p);
      const cFarShade = mixCol([92, 104, 124], [18, 26, 46], p);
      const cSnow = mixCol([242, 246, 252], [112, 134, 168], p);

      for (let x = 0; x < W; x++) {
        const idx = (((x + farOff) % W) + W) % W;
        const nextIdx = (idx + 1) % W;
        const h = Math.round(scene.farPeaks[idx]);
        const topY = LAKE_TOP - h;
        const slope = scene.farPeaks[nextIdx] - scene.farPeaks[idx];
        px(x, topY, 1, h, slope > 0 ? cFarShade : cFarRock);
        if (h > 22) {
          const snowH = Math.min(h - 20, 6 + (slope < 0 ? 2 : 0));
          px(x, topY, 1, snowH, cSnow);
        }
      }

      const cNearLit = mixCol([166, 134, 102], [32, 39, 58], p);
      const cNearShd = mixCol([126, 98, 76], [20, 26, 42], p);
      const cNearRim = mixCol([194, 162, 124], [48, 59, 86], p);

      for (let x = 0; x < W; x++) {
        const idx = (((x + nearOff) % W) + W) % W;
        const nextIdx = (idx + 1) % W;
        const h = Math.round(scene.nearHills[idx]);
        const topY = LAKE_TOP - h;
        const slope = scene.nearHills[nextIdx] - scene.nearHills[idx];
        px(x, topY, 1, h, slope > 0.1 ? cNearShd : cNearLit);
        if (slope <= 0.1) px(x, topY, 1, 1, cNearRim);
      }
    };

    const drawPangongLake = (p: number) => {
      const W = scene.w;
      const state = stateRef.current;
      const lakeH = ROAD_TOP - LAKE_TOP;
      const lakeOff = state.scroll * 0.48;

      for (let y = 0; y < lakeH; y++) {
        const ty = y / lakeH;
        const dayCol = lerpRGB([28, 126, 178], [58, 186, 198], ty);
        const nightCol = lerpRGB([18, 36, 68], [26, 52, 88], ty);
        px(0, LAKE_TOP + y, W, 1, mixCol(dayCol, nightCol, p));
      }

      const sparkleCol = mixCol([152, 232, 240], [74, 114, 168], p, 0.72);
      const sparkleCount = Math.max(30, Math.round(W * 0.085));
      for (let i = 0; i < sparkleCount; i++) {
        const wy = LAKE_TOP + 2 + ((i * 7) % (lakeH - 4));
        const wx =
          ((Math.floor(
            hash1(i * 11) * W - lakeOff * (0.8 + (wy - LAKE_TOP) * 0.02)
          ) %
            W) +
            W) %
          W;
        px(wx, wy, 4 + (i % 5) * 2, 1, sparkleCol);
      }

      if (p > 0.15) {
        const moonRefAlpha = clamp((p - 0.15) / 0.85, 0, 1);
        for (let y = LAKE_TOP + 1; y < ROAD_TOP - 1; y++) {
          const prog = (y - LAKE_TOP) / lakeH;
          const halfW = Math.round(
            5 + prog * 8 + Math.sin(y * 0.6 + state.time * 0.06) * 2
          );
          const shift = Math.round(
            Math.cos(y * 0.5 - state.time * 0.05) * 1.5
          );
          if (halfW > 0) {
            px(
              scene.moonX - halfW + shift,
              y,
              halfW * 2,
              1,
              rgbStr([186, 214, 248], moonRefAlpha * (0.28 + (1 - prog) * 0.2))
            );
          }
        }
      }

      px(
        0,
        ROAD_TOP - 1,
        W,
        1,
        mixCol([192, 236, 236], [52, 78, 112], p, 0.75)
      );
    };

    const drawGravelRoad = (p: number) => {
      const W = scene.w;
      const state = stateRef.current;
      const roadH = H - ROAD_TOP;
      const roadOff = state.scroll * 1.45;
      const beamStart = scene.riderX + 66;

      for (let y = 0; y < roadH; y++) {
        const ty = y / roadH;
        const dCol = lerpRGB([164, 158, 148], [122, 116, 108], ty);
        const nCol = lerpRGB([34, 38, 48], [20, 24, 32], ty);
        px(0, ROAD_TOP + y, W, 1, mixCol(dCol, nCol, p));
      }

      px(
        0,
        ROAD_TOP + 11,
        W,
        3,
        mixCol([136, 130, 120], [24, 28, 36], p, 0.6)
      );
      px(
        0,
        ROAD_TOP + 20,
        W,
        2,
        mixCol([130, 124, 114], [22, 26, 34], p, 0.5)
      );

      scene.pebbles.forEach((pb) => {
        const pxPos = (((pb.x - roadOff) % W) + W) % W;
        let col: string;
        if (
          p > 0.15 &&
          pxPos > beamStart &&
          pxPos < beamStart + 150 &&
          pb.y > ROAD_TOP + 3
        ) {
          const strength = clamp(1 - (pxPos - beamStart) / 150, 0, 1) * p;
          col = rgbStr(
            lerpRGB([26, 30, 40], [242, 228, 186], strength * 0.85)
          );
        } else {
          const dPeb: RGB = pb.shade > 0.5 ? [190, 184, 174] : [96, 92, 86];
          const nPeb: RGB = pb.shade > 0.5 ? [54, 60, 74] : [14, 17, 24];
          col = mixCol(dPeb, nPeb, p);
        }
        px(pxPos, pb.y, pb.w, pb.h, col);
      });

      dustPuffs.forEach((d) => {
        const a = clamp(d.life / d.maxLife, 0, 1) * (1 - p * 0.45) * 0.55;
        px(
          d.x,
          d.y,
          d.size,
          d.size,
          mixCol([208, 200, 188], [96, 108, 128], p, a)
        );
      });
    };

    const drawRiderAndMotorcycle = (p: number) => {
      const state = stateRef.current;
      const bx = scene.riderX;
      const groundY = 122;
      const bounce = Math.round(Math.sin(state.time * 0.22) * 0.5);
      const by = groundY + bounce;

      px(bx - 4, groundY - 1, 72, 4, rgbStr([10, 12, 18], 0.45));
      px(bx + 2, groundY + 2, 60, 2, rgbStr([10, 12, 18], 0.25));

      if (p > 0.05) {
        for (let i = 0; i < 156; i += 2) {
          const prog = i / 156;
          const topY = by - 30 + prog * 18;
          const botY = by - 24 + prog * 34;
          const a = (1 - prog) * 0.3 * p;
          px(
            bx + 65 + i,
            topY,
            2,
            Math.max(1, botY - topY),
            rgbStr([255, 246, 204], a)
          );
        }
        for (let i = 0; i < 88; i += 2) {
          const prog = i / 88;
          const topY = by - 29 + prog * 12;
          const botY = by - 25 + prog * 20;
          const a = (1 - prog) * 0.26 * p;
          px(
            bx + 65 + i,
            topY,
            2,
            Math.max(1, botY - topY),
            rgbStr([255, 252, 232], a)
          );
        }
        px(bx - 16, groundY - 2, 22, 4, rgbStr([255, 68, 36], 0.22 * p));
        px(bx - 10, groundY - 1, 13, 2, rgbStr([255, 104, 52], 0.28 * p));
      }

      const drawWheel = (cx: number, cy: number, r: number) => {
        const tireCol = mixCol([32, 34, 38], [16, 18, 24], p);
        const rimCol = mixCol([188, 196, 204], [126, 138, 156], p);
        const hubCol = mixCol([132, 140, 150], [82, 92, 108], p);

        for (let dy = -r; dy <= r; dy++) {
          for (let dx = -r; dx <= r; dx++) {
            const d = Math.hypot(dx, dy);
            if (d <= r && d > r - 3.0) {
              px(cx + dx, cy + dy, 1, 1, tireCol);
            } else if (d <= r - 3.0 && d > r - 4.2) {
              px(cx + dx, cy + dy, 1, 1, rimCol);
            }
          }
        }
        const angleOff = state.scroll * 0.22;
        for (let s = 0; s < 5; s++) {
          const ang = angleOff + (s * Math.PI * 2) / 5;
          for (let t = 2; t <= r - 4; t++) {
            px(cx + Math.cos(ang) * t, cy + Math.sin(ang) * t, 1, 1, rimCol);
          }
        }
        px(cx - 2, cy - 2, 4, 4, hubCol);
        px(cx - 1, cy - 1, 2, 2, rimCol);
      };

      drawWheel(bx + 11, by - 9, 9);
      drawWheel(bx + 57, by - 9, 9);

      const chromeLight = mixCol([210, 216, 222], [136, 148, 166], p);
      const chromeDark = mixCol([118, 124, 132], [68, 76, 90], p);
      px(bx + 6, by - 11, 25, 4, chromeDark);
      px(bx + 7, by - 11, 23, 2, chromeLight);
      px(bx + 29, by - 12, 6, 3, chromeDark);

      const engLight = mixCol([166, 174, 182], [96, 106, 122], p);
      const engDark = mixCol([74, 80, 88], [38, 44, 56], p);
      px(bx + 28, by - 21, 13, 11, engDark);
      px(bx + 30, by - 20, 9, 8, engLight);
      px(bx + 30, by - 18, 9, 1, engDark);
      px(bx + 30, by - 16, 9, 1, engDark);
      px(bx + 30, by - 14, 9, 1, engDark);

      const forkCol = mixCol([152, 160, 170], [88, 98, 116], p);
      for (let i = 0; i < 19; i++) {
        px(bx + 49 + i * 0.42, by - 30 + i, 2, 1, forkCol);
      }
      px(bx + 50, by - 21, 14, 2, chromeLight);
      px(bx + 49, by - 19, 4, 2, chromeDark);
      px(bx + 62, by - 19, 4, 2, chromeDark);

      const tankBlack = mixCol([32, 36, 42], [18, 22, 30], p);
      const redStripe = mixCol([214, 48, 48], [156, 34, 42], p);
      px(bx + 30, by - 31, 20, 9, tankBlack);
      px(bx + 32, by - 32, 16, 2, tankBlack);
      px(bx + 33, by - 27, 13, 2, redStripe);
      px(
        bx + 37,
        by - 29,
        7,
        1,
        mixCol([235, 238, 242], [120, 132, 152], p)
      );

      px(bx + 34, by - 36, 13, 5, mixCol([44, 48, 54], [24, 28, 38], p));
      px(bx + 35, by - 37, 11, 2, mixCol([64, 70, 78], [38, 44, 58], p));
      px(bx + 35, by - 33, 11, 1, mixCol([218, 184, 62], [142, 118, 44], p));

      px(bx + 52, by - 35, 11, 11, tankBlack);
      px(bx + 54, by - 38, 7, 4, mixCol([46, 52, 60], [26, 32, 44], p));
      px(bx + 55, by - 32, 6, 2, redStripe);
      px(
        bx + 62,
        by - 31,
        3,
        6,
        mixCol([255, 250, 224], [255, 254, 236], p)
      );
      px(
        bx + 61,
        by - 32,
        5,
        8,
        rgbStr([255, 242, 182], 0.14 + 0.34 * p)
      );
      px(bx + 62, by - 33, 2, 2, "#fff5cc");

      px(bx + 1, by - 23, 14, 3, tankBlack);
      px(bx - 1, by - 24, 3, 4, "#ff3b30");
      px(bx - 3, by - 26, 6, 8, rgbStr([255, 59, 48], 0.12 + 0.28 * p));

      const bagDark = mixCol([30, 34, 40], [16, 20, 28], p);
      const bagMid = mixCol([48, 54, 62], [26, 32, 44], p);
      const strapGrey = mixCol([168, 176, 184], [96, 108, 126], p);

      px(bx + 4, by - 39, 17, 13, bagDark);
      px(bx + 6, by - 40, 13, 2, bagMid);
      px(bx + 6, by - 37, 13, 9, bagMid);
      px(bx + 9, by - 39, 2, 13, strapGrey);
      px(bx + 15, by - 39, 2, 13, strapGrey);

      px(bx + 1, by - 25, 21, 13, bagDark);
      px(bx + 3, by - 24, 17, 10, bagMid);
      for (let i = 0; i < 9; i++) {
        px(bx + 4 + i * 1.6, by - 23 + i, 1, 1, strapGrey);
        px(bx + 18 - i * 1.6, by - 23 + i, 1, 1, strapGrey);
      }
      const embCol = mixCol([236, 240, 245], [160, 174, 194], p);
      px(bx + 9, by - 16, 5, 1, embCol);
      px(bx + 10, by - 17, 3, 1, embCol);
      px(bx + 11, by - 18, 1, 1, embCol);

      px(bx + 21, by - 23, 3, 7, mixCol([126, 206, 238], [62, 112, 148], p));
      px(
        bx + 21,
        by - 24,
        3,
        1,
        mixCol([230, 236, 242], [128, 140, 158], p)
      );

      const pantCol = mixCol([34, 38, 44], [18, 22, 30], p);
      const pantHi = mixCol([56, 62, 70], [32, 38, 50], p);
      const bootCol = mixCol([74, 78, 82], [40, 44, 54], p);
      const jacketGrey = mixCol([132, 138, 144], [68, 76, 92], p);
      const jacketDark = mixCol([42, 46, 52], [22, 26, 36], p);
      const jacketRed = mixCol([216, 46, 46], [148, 32, 40], p);

      px(bx + 21, by - 30, 11, 8, pantCol);
      px(bx + 26, by - 25, 8, 10, pantCol);
      px(bx + 28, by - 24, 2, 7, pantHi);
      px(bx + 26, by - 15, 8, 5, bootCol);
      px(bx + 27, by - 11, 9, 2, pantCol);

      px(bx + 20, by - 47, 13, 18, jacketGrey);
      px(bx + 21, by - 46, 11, 15, jacketDark);
      px(bx + 23, by - 45, 7, 12, jacketGrey);
      px(bx + 22, by - 47, 7, 3, jacketRed);
      for (let i = 0; i < 9; i++) {
        px(bx + 22 + i * 0.7, by - 44 + i, 2, 1, jacketDark);
      }

      for (let i = 0; i < 15; i++) {
        const ax = bx + 29 + i * 1.1;
        const ay = by - 43 + i * 0.45;
        px(ax, ay, 4, 4, i < 11 ? jacketGrey : pantCol);
        if (i >= 2 && i <= 8) px(ax + 1, ay, 2, 1, jacketRed);
      }
      px(bx + 45, by - 36, 5, 4, pantCol);
      px(bx + 48, by - 39, 2, 5, chromeDark);
      px(bx + 47, by - 41, 4, 2, tankBlack);

      const hx = bx + 23;
      const hy = by - 59;
      px(hx + 1, hy, 10, 12, tankBlack);
      px(hx, hy + 2, 12, 8, tankBlack);
      px(
        hx + 2,
        hy + 1,
        5,
        2,
        mixCol([228, 234, 240], [134, 148, 170], p)
      );
      px(hx + 1, hy + 3, 3, 2, mixCol([184, 192, 200], [96, 110, 132], p));
      px(hx + 7, hy + 3, 5, 5, "#4f46e5");
      px(hx + 8, hy + 3, 4, 2, "#06b6d4");
      px(hx + 8, hy + 5, 4, 2, "#a855f7");
      px(hx + 10, hy + 4, 2, 1, "#f472b6");

      px(bx + 59, by - 34, 3, 2, "#ffae00");
      px(bx + 58, by - 35, 5, 4, rgbStr([255, 168, 0], 0.16 + 0.34 * p));
      px(bx + 2, by - 26, 2, 2, "#ffae00");
      px(bx + 1, by - 27, 4, 4, rgbStr([255, 168, 0], 0.16 + 0.32 * p));
    };

    let rafId = 0;
    const render = (now: number) => {
      rafId = requestAnimationFrame(render);
      const state = stateRef.current;

      if (state.themeProgress !== state.targetProgress) {
        const t = clamp(
          (now - state.transitionStart) / state.transitionDuration,
          0,
          1
        );
        state.themeProgress = lerp(
          state.transitionFrom,
          state.targetProgress,
          easeInOutCubic(t)
        );
      }

      state.time += 1;
      state.scroll += 1.35 * SPEED;

      if (Math.random() < 0.12) {
        dustPuffs.push({
          x: scene.riderX + 5 + Math.random() * 3,
          y: 118 + Math.random() * 3,
          vx: -0.42 - Math.random() * 0.22,
          vy: -0.08 - Math.random() * 0.12,
          size: Math.random() > 0.5 ? 2 : 1,
          life: 24 + Math.floor(Math.random() * 12),
          maxLife: 36,
        });
      }
      for (let i = dustPuffs.length - 1; i >= 0; i--) {
        const d = dustPuffs[i];
        d.x += d.vx;
        d.y += d.vy;
        d.life--;
        if (d.life <= 0) dustPuffs.splice(i, 1);
      }

      const p = state.themeProgress;
      ctx.clearRect(0, 0, scene.w, H);
      drawSky(p);
      drawMountains(p);
      drawPangongLake(p);
      drawGravelRoad(p);
      drawRiderAndMotorcycle(p);
    };

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  return (
    <footer
      className="w-full relative select-none pointer-events-none mt-auto"
      aria-label="InsureTalk Pangong Pixel Footer"
    >
      <div
        className="w-full overflow-hidden leading-none"
        style={{
          WebkitMaskImage:
            "linear-gradient(to bottom, rgba(0, 0, 0, 0) 0%, rgba(0, 0, 0, 0.42) 15%, rgba(0, 0, 0, 1) 35%, rgba(0, 0, 0, 1) 100%)",
          maskImage:
            "linear-gradient(to bottom, rgba(0, 0, 0, 0) 0%, rgba(0, 0, 0, 0.42) 15%, rgba(0, 0, 0, 1) 35%, rgba(0, 0, 0, 1) 100%)",
        }}
      >
        <canvas
          ref={canvasRef}
          width={640}
          height={H}
          className="w-full h-[115px] sm:h-[130px] lg:h-[145px] block bg-transparent"
          style={{ imageRendering: "pixelated" }}
        />
      </div>
    </footer>
  );
}
