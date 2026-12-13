"use client";

import { useEffect, useState } from "react";
import BackButton from "@/components/BackButton";
import Link from "next/link";
import LightTrialNotice from "@/components/LightTrialNotice";
import { isNativeApp } from "@/lib/native-push";
import { currentCustomerInfo, planFromCustomerInfo, planPackage, purchasePlan, type PlanId } from "@/lib/purchases";
import type { PurchasesPackage } from "@revenuecat/purchases-capacitor";

const ACCENT = {
  none: {
    card: "border-white/10 bg-gradient-to-b from-[#19212e] to-[#101723]",
    topLine: "via-white/30",
    chip: "border-white/10 bg-white/5 text-slate-300",
    text: "text-slate-200",
    mark: "text-slate-500",
    mock: "border-white/80 bg-[linear-gradient(120deg,#e8eef3_0%,#c3ced9_40%,#f4f7fa_65%,#b9c6d4_100%)] text-slate-700",
    button: "border-white/15 bg-white/5 text-slate-300",
  },
  sky: {
    card: "border-sky-200/25 bg-gradient-to-b from-[#17283c] to-[#0e1725] shadow-[0_0_64px_-24px_rgba(56,189,248,0.35)]",
    topLine: "via-sky-100/80",
    chip: "border-sky-200/20 bg-sky-200/10 text-sky-200",
    text: "text-sky-200",
    mark: "text-sky-300",
    mock: "border-sky-100/30 bg-[linear-gradient(120deg,#314b67_0%,#142236_40%,#203d58_65%,#101a2a_100%)] text-sky-50",
    button: "border-sky-100 bg-gradient-to-r from-sky-200 to-[#c5dfff] text-[#172a40] shadow-[0_0_24px_-8px_rgba(125,211,252,0.5)]",
  },
  gold: {
    card: "border-amber-300/30 bg-gradient-to-b from-[#3a2d12] to-[#1c160a] shadow-[0_0_64px_-24px_rgba(251,191,36,0.45)]",
    topLine: "via-amber-200/80",
    chip: "border-amber-300/25 bg-amber-300/10 text-amber-200",
    text: "text-amber-200",
    mark: "text-amber-300",
    mock: "border-amber-200/40 bg-[linear-gradient(120deg,#6b5518_0%,#3a2d12_40%,#8a6f1f_65%,#241c0a_100%)] text-amber-50",
    button: "border-amber-100 bg-gradient-to-r from-amber-200 to-[#f7d98a] text-[#3a2d0a] shadow-[0_0_24px_-8px_rgba(251,191,36,0.55)]",
  },
} as const;

const plans = [
  { name: "LIGHT", tier: "light", label: "라이트", price: "2,000", accent: "none", points: "10", study: false, preview: false, all: false },
  { name: "PREMIUM", tier: "premium", label: "프리미엄", price: "5,000", accent: "sky", points: "200", study: true, preview: true, all: false },
  { name: "MEGA", tier: "mega", label: "메가", price: "8,000", accent: "gold", points: "500", study: true, preview: true, all: true },
] as const;

export default function UpgradePage() {
  const native = isNativeApp();
  const [packages, setPackages] = useState<Partial<Record<PlanId, PurchasesPackage | null>>>({});
  const [currentPlan, setCurrentPlan] = useState<PlanId | "free" | null>(null);
  const [purchasing, setPurchasing] = useState<PlanId | null>(null);
  const [purchaseError, setPurchaseError] = useState("");

  useEffect(() => {
    if (!native) return;
    let cancelled = false;
    void (async () => {
      const info = await currentCustomerInfo().catch(() => null);
      if (!cancelled && info) setCurrentPlan(planFromCustomerInfo(info));
      for (const plan of plans) {
        const pkg = await planPackage(plan.tier).catch(() => null);
        if (!cancelled) setPackages(prev => ({ ...prev, [plan.tier]: pkg }));
      }
    })();
    return () => { cancelled = true; };
  }, [native]);

  async function buy(tier: PlanId) {
    const pkg = packages[tier];
    if (!pkg || purchasing) return;
    setPurchasing(tier);
    setPurchaseError("");
    try {
      const info = await purchasePlan(pkg);
      setCurrentPlan(planFromCustomerInfo(info));
    } catch (error) {
      const userCancelled = error && typeof error === "object" && "userCancelled" in error && (error as { userCancelled?: boolean }).userCancelled;
      if (!userCancelled) setPurchaseError("구매를 완료하지 못했어. 잠시 후 다시 시도해 줘.");
    } finally {
      setPurchasing(null);
    }
  }

  return (
    <main className="relative isolate min-h-screen overflow-hidden bg-[#080e19] text-white selection:bg-sky-300 selection:text-slate-900">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute left-1/2 top-[-420px] h-[760px] w-[900px] -translate-x-1/2 rounded-full bg-sky-400/15 blur-[100px]" />
        <div className="absolute -right-48 top-[520px] h-[540px] w-[540px] rounded-full bg-blue-600/10 blur-[110px]" />
        <div className="absolute inset-x-0 top-0 h-[680px] opacity-[0.06] [background-image:linear-gradient(#a5d8ff_1px,transparent_1px),linear-gradient(90deg,#a5d8ff_1px,transparent_1px)] [background-size:72px_72px] [mask-image:linear-gradient(black,transparent)]" />
      </div>

      <header className="relative mx-auto flex max-w-5xl items-center justify-between px-6 py-6" style={{ paddingTop: "calc(1.5rem + env(safe-area-inset-top))" }}>
        <BackButton className="jelly-control flex h-11 w-11 items-center justify-center rounded-full border border-white/10 bg-white/5 text-slate-300 backdrop-blur-xl transition hover:border-white/30 hover:bg-white/10 active:scale-95">
          <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="m14 6-6 6 6 6" /></svg>
        </BackButton>
        <Link href="/home" className="text-sm font-semibold tracking-[0.2em] text-slate-200">WAGIE<span className="ml-1 text-sky-300">.</span></Link>
      </header>

      <div className="relative mx-auto max-w-5xl px-5 pb-16 pt-10 sm:px-6 sm:pt-16">
        <div className="mb-12 text-center sm:mb-16">
          <p className="mb-6 text-[10px] font-medium tracking-[0.32em] text-sky-200/80">WAGIE MEMBERSHIP</p>
          <h1 className="text-[clamp(2.3rem,7vw,4.4rem)] font-medium leading-[1.2] tracking-[-0.055em]">우리의 대화에<br /><span className="bg-gradient-to-r from-white via-sky-200 to-blue-400 bg-clip-text text-transparent">조금 더 특별함을.</span></h1>
          <p className="mt-6 text-sm leading-relaxed text-slate-400">라이트·프리미엄·메가, 나에게 맞는 와기를 만나 봐.</p>
          <p className="mt-5 inline-flex rounded-full border border-sky-200/20 bg-sky-200/10 px-4 py-2 text-xs font-medium text-sky-200">첫 1개월 무료 체험 · 오픈 예정</p>
          <LightTrialNotice />
          {purchaseError && <p role="alert" className="mt-4 text-sm text-rose-300">{purchaseError}</p>}
        </div>

        <div className="grid gap-5 sm:grid-cols-3 sm:gap-6">
          {plans.map((plan) => {
            const a = ACCENT[plan.accent];
            return (
              <section key={plan.name} aria-labelledby={`plan-${plan.name}`} className={`group relative isolate overflow-hidden rounded-[30px] border p-5 transition duration-500 motion-safe:hover:-translate-y-1 sm:p-7 ${a.card}`}>
                <div aria-hidden="true" className={`pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent to-transparent ${a.topLine}`} />
                <div className={`relative mb-8 flex aspect-[1.7] flex-col justify-between overflow-hidden rounded-[20px] border p-5 shadow-2xl ${a.mock}`}>
                  <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-20 h-72 w-36 rotate-[28deg] bg-white/10 blur-xl transition-transform duration-700 group-hover:translate-x-[-70px]" />
                  <div className="relative flex items-center justify-between">
                    <span className="text-[11px] font-semibold tracking-[0.22em]">WAGIE</span>
                    <span aria-hidden="true" className="flex -space-x-2"><span className="h-6 w-6 rounded-full border border-current opacity-40" /><span className="h-6 w-6 rounded-full border border-current opacity-40" /></span>
                  </div>
                  <div className="relative flex items-end justify-between">
                    <span className="text-xl font-medium tracking-[0.14em]">{plan.name}</span>
                    <span className="text-[9px] tracking-[0.14em] opacity-60">MEMBERSHIP</span>
                  </div>
                </div>
                <div className="mb-6 flex items-center gap-3">
                  <div aria-hidden="true" className={`flex h-9 w-9 items-center justify-center rounded-xl border ${a.chip}`}>
                    <svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
                      {plan.accent !== "none" ? <><path d="m12 2 3 7 7 3-7 3-3 7-3-7-7-3 7-3 3-7Z" /><path d="m19 2 1 2 2 1-2 1-1 2-1-2-2-1 2-1 1-2Z" /></> : <><circle cx="12" cy="12" r="8" /><path d="m8 12 3 3 5-6" /></>}
                    </svg>
                  </div>
                  <h2 id={`plan-${plan.name}`} className="text-lg font-medium">{plan.label}</h2>
                </div>
                <p className={`mb-3 text-xs font-medium ${a.text}`}>첫 1개월 무료</p>
                <p className="mb-2 flex flex-wrap items-baseline gap-1.5">
                  <span className="text-lg text-slate-400">₩</span>
                  <span className="text-[52px] font-light leading-none tracking-[-0.04em] tabular-nums">{plan.price}</span>
                  <span className="ml-1 text-xs text-slate-400">/ 월</span>
                </p>
                <p className="mb-7 text-xs leading-relaxed text-slate-400">무료 체험 종료 후 월 {plan.price}원</p>
                <ul className="mb-7 space-y-3 border-t border-white/10 pt-5 text-sm text-slate-200">
                  <li className="flex items-center gap-2"><span aria-hidden="true" className={a.mark}>✓</span>일반 AI 이용</li>
                  <li className="flex items-center gap-2"><span aria-hidden="true" className={a.mark}>✓</span>매월 {plan.points}P 지급</li>
                  <li className={`flex items-center gap-2 ${plan.study ? "" : "text-slate-500"}`}><span aria-hidden="true" className={plan.study ? a.mark : "text-slate-500"}>{plan.study ? "✓" : "✕"}</span>학습용 AI 이용{plan.study ? "" : " (미포함)"}</li>
                  {plan.preview && <li className="flex items-center gap-2"><span aria-hidden="true" className={a.mark}>✓</span>새 기능 미리보기</li>}
                  {plan.all && <li className="flex items-center gap-2"><span aria-hidden="true" className={a.mark}>✓</span>모든 기능 다 포함</li>}
                </ul>
                {(() => {
                  const owned = currentPlan === plan.tier;
                  const pkg = packages[plan.tier];
                  const ready = native && pkg;
                  const label = owned ? "이용 중" : purchasing === plan.tier ? "구매 처리 중…" : ready ? `${pkg.product.priceString}으로 시작하기` : native ? "상품 준비 중" : "앱에서 구매할 수 있어";
                  return (
                    <button type="button" disabled={owned || !ready || purchasing !== null} onClick={() => buy(plan.tier)}
                      className={`flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border text-sm font-medium ${ready && !owned ? "" : "cursor-not-allowed"} ${a.button}`}>
                      {!ready && <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><rect x="5" y="10" width="14" height="11" rx="3" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></svg>}
                      {label}
                    </button>
                  );
                })()}
              </section>
            );
          })}
        </div>
        <section aria-labelledby="plan-comparison" className="mt-10 overflow-hidden rounded-[24px] border border-white/10 bg-white/[0.03]">
          <h2 id="plan-comparison" className="px-5 pb-4 pt-6 text-lg font-medium sm:px-7">기능 비교</h2>
          <table className="w-full table-fixed text-sm">
            <caption className="sr-only">라이트·프리미엄·메가의 멤버십 혜택 비교</caption>
            <thead>
              <tr className="border-b border-white/10 text-xs text-slate-400">
                <th scope="col" className="w-[34%] px-5 py-4 text-left font-normal sm:px-7">기능</th>
                <th scope="col" className="px-2 py-4 font-medium text-slate-200">라이트</th>
                <th scope="col" className="px-2 py-4 font-medium text-sky-200">프리미엄</th>
                <th scope="col" className="px-2 py-4 font-medium text-amber-200">메가</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-white/5"><th scope="row" className="px-5 py-5 text-left font-normal text-slate-300 sm:px-7">매월 P 지급</th><td className="px-2 py-5 text-center text-slate-200">10P</td><td className="px-2 py-5 text-center text-sky-200">200P</td><td className="px-2 py-5 text-center text-amber-200">500P</td></tr>
              <tr className="border-b border-white/5">
                <th scope="row" className="px-5 py-5 text-left font-normal text-slate-300 sm:px-7">일반 AI</th>
                <td className="px-2 py-5 text-center text-slate-200">포함</td>
                <td className="px-2 py-5 text-center text-sky-200">포함</td>
                <td className="px-2 py-5 text-center text-amber-200">포함</td>
              </tr>
              <tr className="border-b border-white/5">
                <th scope="row" className="px-5 py-5 text-left font-normal text-slate-300 sm:px-7">학습용 AI</th>
                <td className="px-2 py-5 text-center text-slate-500">미포함</td>
                <td className="px-2 py-5 text-center text-sky-200">포함</td>
                <td className="px-2 py-5 text-center text-amber-200">포함</td>
              </tr>
              <tr className="border-b border-white/5">
                <th scope="row" className="px-5 py-5 text-left font-normal text-slate-300 sm:px-7">새 기능 미리보기</th>
                <td className="px-2 py-5 text-center text-slate-500">미포함</td>
                <td className="px-2 py-5 text-center text-sky-200">포함</td>
                <td className="px-2 py-5 text-center text-amber-200">포함</td>
              </tr>
              <tr>
                <th scope="row" className="px-5 py-5 text-left font-normal text-slate-300 sm:px-7">모든 기능 다 포함</th>
                <td className="px-2 py-5 text-center text-slate-500">미포함</td>
                <td className="px-2 py-5 text-center text-slate-500">미포함</td>
                <td className="px-2 py-5 text-center text-amber-200">포함</td>
              </tr>
            </tbody>
          </table>
          <p className="border-t border-white/5 px-5 py-4 text-xs leading-5 text-slate-400 sm:px-7">정식 오픈 시 제공할 멤버십 혜택이에요.</p>
        </section>
        <p className="mt-9 text-center text-xs leading-6 text-slate-400">라이트·프리미엄·메가는 출시 예정이에요.<br />현재 유료 구독 구매는 제공하지 않아요.</p>
      </div>
    </main>
  );
}
