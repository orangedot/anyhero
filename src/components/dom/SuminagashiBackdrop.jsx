import React, { useEffect, useRef } from 'react';
import useGameStore from '../../store/gameStore';
import { useTheme } from '../../utils/theme';

/**
 * Mathematical Suminagashi / Ebru Marbling Tray Engine
 *
 * Implements exact area-preserving radial drop displacement:
 *   P' = C + (P - C) * sqrt(1 + r^2 / |P - C|^2)
 * and exponential five-tine comb drag displacement:
 *   P' = P + u * A * exp(-d_perp / lambda)
 */
const VERTEX_COUNT = 240;

const LIGHT_DROPS = [
  // Cluster 1 (Upper-Left): Indigo -> Ox-Gall -> Indigo -> Vermilion -> Ochre
  { x: 0.25, y: 0.36, r: 0.18, color: 'rgba(27, 42, 73, 0.13)' },
  { x: 0.26, y: 0.37, r: 0.135, color: 'rgba(243, 236, 221, 0.92)' },
  { x: 0.24, y: 0.35, r: 0.11, color: 'rgba(27, 42, 73, 0.11)' },
  { x: 0.245, y: 0.355, r: 0.088, color: 'rgba(196, 69, 45, 0.16)' },
  { x: 0.25, y: 0.36, r: 0.044, color: 'rgba(224, 165, 38, 0.22)' },
  // Cluster 2 (Lower-Right, pressing against Cluster 1): Celadon -> Ox-Gall -> Celadon -> Ochre -> Indigo
  { x: 0.72, y: 0.58, r: 0.19, color: 'rgba(47, 127, 121, 0.14)' },
  { x: 0.71, y: 0.57, r: 0.14, color: 'rgba(243, 236, 221, 0.92)' },
  { x: 0.725, y: 0.585, r: 0.115, color: 'rgba(47, 127, 121, 0.13)' },
  { x: 0.72, y: 0.58, r: 0.086, color: 'rgba(224, 165, 38, 0.18)' },
  { x: 0.72, y: 0.58, r: 0.045, color: 'rgba(27, 42, 73, 0.18)' }
];

const DARK_DROPS = [
  // Cluster 1 (Upper-Left)
  { x: 0.25, y: 0.36, r: 0.18, color: 'rgba(79, 163, 155, 0.10)' },
  { x: 0.26, y: 0.37, r: 0.135, color: 'rgba(22, 18, 14, 0.88)' },
  { x: 0.24, y: 0.35, r: 0.11, color: 'rgba(123, 150, 201, 0.09)' },
  { x: 0.245, y: 0.355, r: 0.088, color: 'rgba(223, 100, 77, 0.13)' },
  { x: 0.25, y: 0.36, r: 0.044, color: 'rgba(224, 165, 38, 0.16)' },
  // Cluster 2 (Lower-Right)
  { x: 0.72, y: 0.58, r: 0.19, color: 'rgba(123, 150, 201, 0.10)' },
  { x: 0.71, y: 0.57, r: 0.14, color: 'rgba(22, 18, 14, 0.88)' },
  { x: 0.725, y: 0.585, r: 0.115, color: 'rgba(79, 163, 155, 0.11)' },
  { x: 0.72, y: 0.58, r: 0.086, color: 'rgba(224, 165, 38, 0.14)' },
  { x: 0.72, y: 0.58, r: 0.045, color: 'rgba(79, 163, 155, 0.15)' }
];

function createCircleRing(cx, cy, radius, color) {
  const pts = new Array(VERTEX_COUNT);
  for (let i = 0; i < VERTEX_COUNT; i++) {
    const theta = (i / VERTEX_COUNT) * Math.PI * 2;
    pts[i] = {
      x: cx + Math.cos(theta) * radius,
      y: cy + Math.sin(theta) * radius
    };
  }
  return { color, pts };
}

function displaceByDrop(rings, cx, cy, r) {
  const rSq = r * r;
  for (const ring of rings) {
    for (const p of ring.pts) {
      const dx = p.x - cx;
      const dy = p.y - cy;
      const distSq = dx * dx + dy * dy;
      if (distSq < 1e-7) continue;
      const factor = Math.sqrt(1 + rSq / distSq);
      p.x = cx + dx * factor;
      p.y = cy + dy * factor;
    }
  }
}

function applyFiveTineComb(rings, width, height, combStrength = 1) {
  const tinePositions = [0.22, 0.36, 0.5, 0.64, 0.78];
  const amplitude = Math.min(width, height) * 0.11 * combStrength;
  const falloff = Math.min(width, height) * 0.048;

  // Diagonal five-tine comb pass drawing feathered chevrons across the rings
  const ux = 0.82;
  const uy = -0.57;
  const nx = 0.57;
  const ny = 0.82;

  for (const ring of rings) {
    for (const p of ring.pts) {
      const projPerp = (p.x / width) * nx + (p.y / height) * ny;
      let disp = 0;
      for (let t = 0; t < tinePositions.length; t++) {
        const dPerp = Math.abs(projPerp - tinePositions[t]) * Math.min(width, height);
        const dir = t % 2 === 0 ? 1 : -0.65;
        disp += dir * amplitude * Math.exp(-dPerp / falloff);
      }
      p.x += ux * disp;
      p.y += uy * disp;
    }
  }
}

function buildMarbledComposition(width, height, isDark, combProgress = 1) {
  const palette = isDark ? DARK_DROPS : LIGHT_DROPS;
  const minDim = Math.min(width, height);
  const rings = [];

  for (let i = 0; i < palette.length; i++) {
    const item = palette[i];
    const cx = item.x * width;
    const cy = item.y * height;
    const r = item.r * minDim;

    displaceByDrop(rings, cx, cy, r);
    rings.push(createCircleRing(cx, cy, r, item.color));
  }

  applyFiveTineComb(rings, width, height, combProgress);
  return rings;
}

export default function SuminagashiBackdrop({ mode = 'menu' }) {
  const canvasRef = useRef(null);
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';
  const currentPitch = useGameStore(s => s.currentPitch);
  const lastHit = useGameStore(s => s.lastHit);
  const livePulsesRef = useRef([]);

  useEffect(() => {
    if ((currentPitch && currentPitch > 30) || lastHit) {
      const now = performance.now();
      const last = livePulsesRef.current[livePulsesRef.current.length - 1];
      if (!last || now - last.born > 550) {
        livePulsesRef.current.push({
          born: now,
          nx: 0.32 + ((Math.round(currentPitch || 440) % 37) / 37) * 0.36,
          ny: 0.42 + ((Math.round(currentPitch || 440) % 23) / 23) * 0.24
        });
        if (livePulsesRef.current.length > 5) {
          livePulsesRef.current.shift();
        }
      }
    }
  }, [currentPitch, lastHit]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const mql = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const reducedMotion = Boolean(mql?.matches);
    const startTime = performance.now();
    let rafId = null;

    const renderFrame = (now) => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = canvas.clientWidth || window.innerWidth;
      const height = canvas.clientHeight || window.innerHeight;
      if (canvas.width !== Math.floor(width * dpr) || canvas.height !== Math.floor(height * dpr)) {
        canvas.width = Math.floor(width * dpr);
        canvas.height = Math.floor(height * dpr);
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, width, height);

      const elapsed = reducedMotion ? 1200 : now - startTime;
      // Start with all 10 drops formed and gently finish the 5-tine comb stroke over 900ms
      const rawComb = Math.min(1, 0.55 + (elapsed / 900) * 0.45);
      const combProgress = 1 - Math.pow(1 - rawComb, 2.4);
      const rings = buildMarbledComposition(width, height, isDark, combProgress);

      const activePulses = livePulsesRef.current;
      for (const pulse of activePulses) {
        const age = Math.min(1, (now - pulse.born) / 1400);
        if (age > 0 && age < 1) {
          const r = age * Math.min(width, height) * 0.045;
          displaceByDrop(rings, pulse.nx * width, pulse.ny * height, r);
        }
      }

      for (const ring of rings) {
        const pts = ring.pts;
        if (pts.length < 3) continue;
        ctx.beginPath();
        const midX0 = (pts[pts.length - 1].x + pts[0].x) * 0.5;
        const midY0 = (pts[pts.length - 1].y + pts[0].y) * 0.5;
        ctx.moveTo(midX0, midY0);
        for (let i = 0; i < pts.length; i++) {
          const next = pts[(i + 1) % pts.length];
          const midX = (pts[i].x + next.x) * 0.5;
          const midY = (pts[i].y + next.y) * 0.5;
          ctx.quadraticCurveTo(pts[i].x, pts[i].y, midX, midY);
        }
        ctx.closePath();
        ctx.fillStyle = ring.color;
        ctx.fill();
        ctx.strokeStyle = isDark
          ? 'rgba(243, 236, 221, 0.038)'
          : 'rgba(58, 42, 30, 0.048)';
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }

      ctx.restore();

      if (typeof window !== 'undefined') {
        window.__suminagashiState = {
          rendered: true,
          reducedMotion,
          ringsCount: rings.length,
          vertexCount: rings.length * VERTEX_COUNT,
          mode
        };
      }

      if (!reducedMotion && (rawComb < 1 || activePulses.some(p => now - p.born < 1400))) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    renderFrame(performance.now());

    const onResize = () => renderFrame(performance.now());
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [isDark, mode, currentPitch, lastHit]);

  return (
    <canvas
      ref={canvasRef}
      className="suminagashi-water-canvas"
      aria-hidden="true"
    />
  );
}
