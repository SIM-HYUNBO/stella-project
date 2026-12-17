"use client";

import Link from "next/link";
import { ArrowLeft, Cloud, Droplet, Flower2, Heart, Keyboard, Moon, RotateCcw, Sparkles, Star, Sun, Volume2, VolumeX } from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { createElasticDuckRenderer, elasticPull, ELASTIC_CANVAS_SCALE } from "@/lib/elastic-duck";
import { playPebbleKeycap, type KeycapMaterial } from "@/lib/keycap-audio";
import styles from "./stress.module.css";

const spriteUrl = "/characters/elastic-wagie.png";
const origin = { x: 0, y: 0 };
type Point = { x: number; y: number };
const keycapSets: { material: KeycapMaterial; label: string; description: string }[] = [
  { material: "pebble", label: "조약돌", description: "묵직한 또각" },
  { material: "wood", label: "우드", description: "낮고 단단한 통통" },
  { material: "glass", label: "유리", description: "맑고 짧은 딱" },
  { material: "jelly", label: "젤리", description: "말랑하게 튀는 뽁" },
];
const keys = [
  { label: "별", Icon: Star, pitch: 1.22 }, { label: "하트", Icon: Heart, pitch: 1.06 }, { label: "달", Icon: Moon, pitch: .87 },
  { label: "햇살", Icon: Sun, pitch: 1.16 }, { label: "구름", Icon: Cloud, pitch: .95 }, { label: "물방울", Icon: Droplet, pitch: 1.1 },
  { label: "꽃", Icon: Flower2, pitch: 1.01 }, { label: "반짝임", Icon: Sparkles, pitch: 1.3 }, { label: "조약돌", Icon: null, pitch: .8 },
];

export default function StressPage() {
  const stageRef = useRef<HTMLButtonElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const renderer = useRef<ReturnType<typeof createElasticDuckRenderer>>(undefined);
  const frame = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const grab = useRef<{ id: number; anchor: Point } | null>(null);
  const physics = useRef({
    position: { ...origin }, velocity: { ...origin }, target: { ...origin },
    anchor: { x: 0.5, y: 0.55 }, angle: 0, waveAt: 0, waveStrength: 0,
  });
  const [ready, setReady] = useState(false);
  const [grabbed, setGrabbed] = useState(false);
  const [activity, setActivity] = useState<"duck" | "keys">("duck");
  const [muted, setMuted] = useState(false);
  const [material, setMaterial] = useState<KeycapMaterial>("pebble");
  const soundingPointers = useRef(new Map<number, KeycapMaterial>());

  function draw(now = performance.now()) {
    const { anchor, position, angle, waveAt, waveStrength } = physics.current;
    const age = waveAt ? Math.max(0, (now - waveAt) / 1000) : 0;
    renderer.current?.draw(anchor.x, anchor.y, position.x, position.y, angle,
      age, age < 1.1 ? waveStrength * Math.exp(-age * 3.8) : 0);
  }

  function animate() {
    if (frame.current) return;
    let previous = performance.now();
    const tick = (now: number) => {
      const dt = Math.min((now - previous) / 1000, 1 / 30);
      previous = now;
      const { target, position, velocity, waveAt, waveStrength } = physics.current;
      const holding = Boolean(grab.current);
      const stiffness = holding ? 380 : 280;
      const damping = holding ? 24 : 10.5;
      const step = dt / 2;
      for (let i = 0; i < 2; i++) {
        for (const axis of ["x", "y"] as const) {
          velocity[axis] += ((target[axis] - position[axis]) * stiffness - velocity[axis] * damping) * step;
          position[axis] += velocity[axis] * step;
        }
      }
      const visibleWave = waveStrength > 0 && now - waveAt < 1100;
      if (!visibleWave && Math.hypot(target.x - position.x, target.y - position.y, velocity.x, velocity.y) < 0.002) {
        Object.assign(position, target);
        Object.assign(velocity, origin);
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
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      state.position = { ...origin };
      state.velocity = { ...origin };
      state.waveStrength = 0;
      draw();
    } else animate();
  }

  function aim(point: Point) {
    const state = physics.current;
    state.target = point;
    if (Math.hypot(point.x, point.y) > 0.035) state.angle = Math.atan2(point.y, point.x);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      physics.current.position = { ...point };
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
    state.waveStrength = 0;
    draw();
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
        {activity === "duck" ? <button type="button" onClick={reset} className={styles.reset}><RotateCcw size={17} aria-hidden="true" /> 처음 모양</button>
          : <button type="button" onClick={() => setMuted(value => !value)} className={styles.reset} aria-label="키캡 소리 끄기" aria-pressed={muted}>
            {muted ? <VolumeX size={17} aria-hidden="true" /> : <Volume2 size={17} aria-hidden="true" />} {muted ? "소리 꺼짐" : "소리 켜짐"}
          </button>}
      </header>
      <div className={styles.picker} role="group" aria-label="스트레스 풀기 종류">
        <button type="button" aria-pressed={activity === "duck"} onClick={() => setActivity("duck")}>엘라스틱 오리</button>
        <button type="button" aria-pressed={activity === "keys"} onClick={() => setActivity("keys")}><Keyboard size={17} aria-hidden="true" /> 키캡 누르기</button>
      </div>
      <section className={styles.content} hidden={activity !== "duck"}>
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
      {activity === "keys" && <section className={styles.content} aria-labelledby="stress-keys-title">
        <h1 id="stress-keys-title">키캡 누르기</h1>
        <p>키를 눌렀다 떼며 또각거리는 소리를 들어 봐.</p>
        <div className={styles.keypad} data-material={material}>
          {keys.map(({ label, Icon, pitch }) => <button type="button" key={label} className={styles.key} aria-label={`${label} 키`}
            onPointerDown={event => {
              if (muted || event.button !== 0) return;
              event.currentTarget.setPointerCapture(event.pointerId);
              soundingPointers.current.set(event.pointerId, material);
              void playPebbleKeycap(pitch, "down", material);
            }}
            onPointerUp={event => {
              const pressedMaterial = soundingPointers.current.get(event.pointerId);
              soundingPointers.current.delete(event.pointerId);
              if (pressedMaterial && !muted) void playPebbleKeycap(pitch, "up", pressedMaterial);
            }}
            onLostPointerCapture={event => { soundingPointers.current.delete(event.pointerId); }}
            onClick={event => { if (event.detail === 0 && !muted) void playPebbleKeycap(pitch, "tap", material); }}>
            <span>{Icon ? <Icon size={30} strokeWidth={1.8} aria-hidden="true" /> : <span className={styles.pebble} aria-hidden="true" />}</span>
          </button>)}
        </div>
        <div className={styles.keycapSets} role="group" aria-label="키캡 소리 미리 듣고 선택하기">
          {keycapSets.map(set => <div className={styles.keycapSet} key={set.material}>
            <strong>{set.label}</strong>
            <small>{set.description}</small>
            <button type="button" aria-label={`${set.label} 소리 미리 듣기`} onClick={() => void playPebbleKeycap(1, "tap", set.material)}>
              <Volume2 size={14} aria-hidden="true" /> 미리 듣기
            </button>
            <button type="button" aria-label={`${set.label} 적용`} aria-pressed={material === set.material} onClick={() => setMaterial(set.material)}>
              {material === set.material ? "적용 중" : "적용"}
            </button>
          </div>)}
        </div>
      </section>}
    </main>
  );
}
