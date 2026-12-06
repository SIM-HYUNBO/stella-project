export async function registerPushWorker() {
  const registration = await navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
  if (registration.active) return registration;
  const worker = registration.installing || registration.waiting;
  if (!worker) throw Error("알림 서비스를 시작하지 못했어.");
  await new Promise<void>((resolve, reject) => {
    const done = () => {
      if (worker.state === "activated") { cleanup(); resolve(); }
      else if (worker.state === "redundant") { cleanup(); reject(Error("알림 서비스를 다시 연결해 줘.")); }
    };
    const timer = setTimeout(() => { cleanup(); reject(Error("알림 서비스 연결 시간이 초과됐어.")); }, 15000);
    const cleanup = () => { clearTimeout(timer); worker.removeEventListener("statechange", done); };
    worker.addEventListener("statechange", done); done();
  });
  return registration;
}
