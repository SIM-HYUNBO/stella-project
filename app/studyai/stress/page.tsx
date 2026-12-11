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
  const fallbackRef = useRef<HTMLImageElement>(null);
  const renderer = useRef<ReturnType<typeof createElasticDuckRenderer>>(undefined);
  const frame = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const grab = useRef<{ id: number; anchor: Point } | null>(null);
  const physics = useRef({ position: { ...origin }, velocity: { ...origin }, target: { ...origin }, anchor: { x: 0.5, y: 0.55 } });
  const [ready, setReady] = useState(false);
  const [grabbed, setGrabbed] = useState(false);

  function draw() {
    const { anchor, position } = physics.current;
    renderer.current?.draw(anchor.x, anchor.y, position.x, position.y);
    if (!renderer.current && fallbackRef.current) {
      const distance = Math.hypot(position.x, position.y);
      const angle = distance ? Math.atan2(position.y, position.x) : 0;
      fallbackRef.current.style.transformOrigin = `${anchor.x * 100}% ${anchor.y * 100}%`;
      fallbackRef.current.style.transform = `translate(${position.x * 45}%, ${position.y * 45}%) rotate(${angle}rad) scale(${1 + distance * 1.3}, ${1 - distance * 0.45}) rotate(${-angle}rad)`;
    }
  }

  function animate() {
    if (frame.current) return;
    let previous = performance.now();
    const tick = (now: number) => {
      const dt = Math.min((now - previous) / 1000, 1 / 30);
      previous = now;
      const { target, position, velocity } = physics.current;
      const holding = Boolean(grab.current);
      const stiffness = holding ? 380 : 280;
      const damping = holding ? 24 : 7.5;
      const step = dt / 2;
      for (let i = 0; i < 2; i++) {
        for (const axis of ["x", "y"] as const) {
          velocity[axis] += ((target[axis] - position[axis]) * stiffness - velocity[axis] * damping) * step;
          position[axis] += velocity[axis] * step;
        }
      }
      if (Math.hypot(target.x - position.x, target.y - position.y, velocity.x, velocity.y) < 0.002) {
        Object.assign(position, target);
        Object.assign(velocity, origin);
        draw();
        frame.current = 0;
        return;
      }
      draw();
      frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
  }

  function release() {
    clearTimeout(timer.current);
    grab.current = null;
    setGrabbed(false);
    physics.current.target = { ...origin };
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      physics.current.position = { ...origin };
      physics.current.velocity = { ...origin };
      draw();
    } else animate();
  }

  function aim(point: Point) {
    physics.current.target = point;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      physics.current.position = { ...point };
      draw();
    } else animate();
  }

  useEffect(() => {
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    if (!stage || !canvas) return;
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
    grab.current = { id: event.pointerId, anchor };
    physics.current.anchor = anchor;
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
        <button type="button" onClick={release} className={styles.reset}><RotateCcw size={17} aria-hidden="true" /> 처음 모양</button>
      </header>
      <section className={styles.content}>
        <h1>엘라스틱 오리</h1>
        <p>와기를 잡아당겼다가 놓아 봐.</p>
        <button type="button" ref={stageRef} className={styles.stage} data-grabbed={grabbed}
          aria-label="와기 오리 당기기" aria-describedby="elastic-keyboard"
          onPointerDown={start} onPointerMove={move} onPointerUp={end} onPointerCancel={end}
          onLostPointerCapture={end} onKeyDown={keyboard}>
          <span id="elastic-keyboard" className="sr-only">방향키로 당기거나 스페이스 키로 튕겨요.</span>
          <img ref={fallbackRef} src={spriteUrl} alt="" className={styles.sprite} draggable={false} hidden={ready} />
          <canvas ref={canvasRef} aria-hidden="true" className={styles.sprite} hidden={!ready}
            style={{ inset: `${(1 - ELASTIC_CANVAS_SCALE) * 50}%`, width: `${ELASTIC_CANVAS_SCALE * 100}%`, height: `${ELASTIC_CANVAS_SCALE * 100}%` }} />
        </button>
      </section>
    </main>
  );
}
