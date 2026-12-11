"use client";

import Link from "next/link";
import { ArrowLeft, RotateCcw } from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { createElasticDuckRenderer, elasticPull, ELASTIC_CANVAS_SCALE } from "@/lib/elastic-duck";
import styles from "./stress.module.css";

const spriteUrl = "/characters/elastic-wagie.png";
const origin = { x: 0, y: 0 };
type Point = { x: number; y: number };

export default function StressPage() {
  const stageRef = useRef<HTMLButtonElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const renderer = useRef<ReturnType<typeof createElasticDuckRenderer>>(undefined);
  const frame = useRef(0);
  const reducedMotion = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const grab = useRef<{ id: number; anchor: Point; startedAt: number } | null>(null);
  const physics = useRef({
    position: { ...origin }, velocity: { ...origin }, target: { ...origin },
    body: { ...origin }, bodyVelocity: { ...origin },
    anchor: { x: 0.5, y: 0.55 }, angle: 0, waveAt: 0, waveStrength: 0,
  });
  const [ready, setReady] = useState(false);
  const [grabbed, setGrabbed] = useState(false);

  function draw(now = performance.now()) {
    const { anchor, position, body, angle, waveAt, waveStrength, target, velocity } = physics.current;
    const age = waveAt ? Math.max(0, (now - waveAt) / 1000) : 0;
    const held = grab.current;
    renderer.current?.draw({
      anchor, pull: position, body, angle,
      releaseAge: age,
      releaseStrength: age < 1.1 ? waveStrength * Math.exp(-age * 3.8) : 0,
      heldPhase: held ? (now - held.startedAt) * 0.018 : 0,
      heldStrength: held && !reducedMotion.current
        ? Math.min(0.044, Math.hypot(target.x, target.y) * 0.09 + Math.hypot(velocity.x, velocity.y) * 0.004)
        : 0,
    });
  }

  function animate() {
    if (frame.current) return;
    let previous = performance.now();
    const tick = (now: number) => {
      const dt = Math.min((now - previous) / 1000, 1 / 30);
      previous = now;
      const { target, position, velocity, body, bodyVelocity, waveAt, waveStrength } = physics.current;
      const holding = Boolean(grab.current);
      const stiffness = holding ? 380 : 280;
      const damping = holding ? 24 : 10.5;
      const step = dt / 2;
      for (let i = 0; i < 2; i++) {
        for (const axis of ["x", "y"] as const) {
          velocity[axis] += ((target[axis] - position[axis]) * stiffness - velocity[axis] * damping) * step;
          position[axis] += velocity[axis] * step;
          bodyVelocity[axis] += ((target[axis] * 0.24 - body[axis]) * 115 - bodyVelocity[axis] * 10.5) * step;
          body[axis] += bodyVelocity[axis] * step;
        }
      }
      const visibleWave = (holding && Math.hypot(target.x, target.y) > 0.015) || (waveStrength > 0 && now - waveAt < 1100);
      const motion = Math.hypot(target.x - position.x, target.y - position.y, velocity.x, velocity.y,
        target.x * 0.24 - body.x, target.y * 0.24 - body.y, bodyVelocity.x, bodyVelocity.y);
      if (!visibleWave && motion < 0.002) {
        Object.assign(position, target);
        Object.assign(velocity, origin);
        Object.assign(body, { x: target.x * 0.24, y: target.y * 0.24 });
        Object.assign(bodyVelocity, origin);
        draw(now);
        frame.current = 0;
        return;
      }
      draw(now);
      frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
  }

  function release() {
    clearTimeout(timer.current);
    grab.current = null;
    setGrabbed(false);
    const state = physics.current;
    state.waveAt = performance.now();
    state.waveStrength = Math.min(0.061, 0.16 * Math.hypot(state.position.x, state.position.y));
    state.target = { ...origin };
    if (reducedMotion.current) {
      state.position = { ...origin };
      state.velocity = { ...origin };
      state.body = { ...origin };
      state.bodyVelocity = { ...origin };
      state.waveStrength = 0;
      draw();
    } else animate();
  }

  function aim(point: Point) {
    const state = physics.current;
    state.target = point;
    if (Math.hypot(point.x, point.y) > 0.035) state.angle = Math.atan2(point.y, point.x);
    if (reducedMotion.current) {
      state.position = { ...point };
      state.body = { x: point.x * 0.24, y: point.y * 0.24 };
      draw();
    } else animate();
  }

  function reset() {
    clearTimeout(timer.current);
    cancelAnimationFrame(frame.current);
    frame.current = 0;
    grab.current = null;
    setGrabbed(false);
    const state = physics.current;
    state.target = { ...origin };
    state.position = { ...origin };
    state.velocity = { ...origin };
    state.body = { ...origin };
    state.bodyVelocity = { ...origin };
    state.waveStrength = 0;
    draw();
  }

  useEffect(() => {
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    if (!stage || !canvas) return;
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updatePreference = () => { reducedMotion.current = preference.matches; };
    updatePreference();
    preference.addEventListener("change", updatePreference);
    const sprite = new window.Image();
    const resize = () => {
      const size = Math.max(1, Math.round(stage.clientWidth * ELASTIC_CANVAS_SCALE * Math.min(window.devicePixelRatio || 1, 2)));
      if (canvas.width !== size || canvas.height !== size) { canvas.width = size; canvas.height = size; }
      draw();
    };
    sprite.onload = () => {
      renderer.current = createElasticDuckRenderer(canvas, sprite);
      resize();
      setReady(Boolean(renderer.current));
    };
    sprite.src = spriteUrl;
    const observer = new ResizeObserver(resize);
    observer.observe(stage);
    const lost = () => { renderer.current = undefined; setReady(false); draw(); };
    canvas.addEventListener("webglcontextlost", lost);
    return () => {
      sprite.onload = null;
      preference.removeEventListener("change", updatePreference);
      canvas.removeEventListener("webglcontextlost", lost);
      observer.disconnect();
      clearTimeout(timer.current);
      cancelAnimationFrame(frame.current);
      frame.current = 0;
      renderer.current?.dispose();
      renderer.current = undefined;
    };
  }, []);

  function location(event: PointerEvent<HTMLButtonElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    return { x: (event.clientX - rect.left) / rect.width, y: (event.clientY - rect.top) / rect.height };
  }

  function start(event: PointerEvent<HTMLButtonElement>) {
    if (grab.current || event.button !== 0) return;
    const anchor = location(event);
    if (anchor.x < 0.12 || anchor.x > 0.88 || anchor.y < 0.1 || anchor.y > 0.9) return;
    clearTimeout(timer.current);
    grab.current = { id: event.pointerId, anchor, startedAt: performance.now() };
    physics.current.anchor = anchor;
    physics.current.waveStrength = 0;
    event.currentTarget.setPointerCapture(event.pointerId);
    setGrabbed(true);
  }

  function move(event: PointerEvent<HTMLButtonElement>) {
    if (grab.current?.id !== event.pointerId) return;
    const point = location(event);
    aim(elasticPull((point.x - grab.current.anchor.x) * 1.7, (point.y - grab.current.anchor.y) * 1.7));
  }

  function end(event: PointerEvent<HTMLButtonElement>) {
    if (grab.current?.id === event.pointerId) release();
  }

  function keyboard(event: KeyboardEvent<HTMLButtonElement>) {
    const directions: Record<string, Point> = {
      ArrowLeft: { x: -0.22, y: 0 }, ArrowRight: { x: 0.22, y: 0 },
      ArrowUp: { x: 0, y: -0.22 }, ArrowDown: { x: 0, y: 0.22 },
      " ": { x: 0, y: -0.21 }, Enter: { x: 0, y: -0.21 },
    };
    const direction = directions[event.key];
    if (!direction || grab.current) return;
    event.preventDefault();
    clearTimeout(timer.current);
    physics.current.anchor = { x: 0.5, y: 0.4 };
    aim(direction);
    timer.current = setTimeout(release, 180);
  }

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <Link href="/studyai/practice" className={styles.back}><ArrowLeft size={19} aria-hidden="true" /> 뒤로가기</Link>
        <button type="button" onClick={reset} className={styles.reset}><RotateCcw size={17} aria-hidden="true" /> 처음 모양</button>
      </header>
      <section className={styles.content}>
        <h1>엘라스틱 오리</h1>
        <p>와기를 잡아당겼다가 놓아 봐.</p>
        <button type="button" ref={stageRef} className={styles.stage} data-grabbed={grabbed}
          aria-label="와기 오리 당기기" aria-describedby="elastic-keyboard"
          onPointerDown={start} onPointerMove={move} onPointerUp={end} onPointerCancel={end}
          onLostPointerCapture={end} onKeyDown={keyboard}>
          <span id="elastic-keyboard" className="sr-only">방향키로 당기거나 스페이스 키로 튕겨요.</span>
          <img src={spriteUrl} alt="" className={styles.sprite} draggable={false} hidden={ready} />
          <canvas ref={canvasRef} aria-hidden="true" className={styles.sprite} hidden={!ready}
            style={{ inset: `${(1 - ELASTIC_CANVAS_SCALE) * 50}%`, width: `${ELASTIC_CANVAS_SCALE * 100}%`, height: `${ELASTIC_CANVAS_SCALE * 100}%` }} />
        </button>
      </section>
    </main>
  );
}
