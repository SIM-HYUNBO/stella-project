import { Capacitor } from "@capacitor/core";
import { Purchases } from "@revenuecat/purchases-capacitor";
import type { CustomerInfo, PurchasesPackage } from "@revenuecat/purchases-capacitor";
import { isNativeApp } from "@/lib/native-push";

/** RevenueCat 대시보드에서 플랜별로 만든 오퍼링 식별자. 패키지 타입은 "월간"으로 통일. */
export const PLAN_OFFERINGS = ["light", "premium", "mega"] as const;
export type PlanId = (typeof PLAN_OFFERINGS)[number];

let configuredUid: string | null = null;

function apiKey(): string | undefined {
  const platform = Capacitor.getPlatform();
  if (platform === "ios") return process.env.NEXT_PUBLIC_REVENUECAT_IOS_API_KEY;
  if (platform === "android") return process.env.NEXT_PUBLIC_REVENUECAT_ANDROID_API_KEY;
  return undefined;
}

/** 로그인한 유저의 uid로 RevenueCat을 구성(또는 유저 전환). 네이티브 앱이 아니면 아무 것도 하지 않음. */
export async function configurePurchases(uid: string) {
  if (!isNativeApp() || configuredUid === uid) return;
  const key = apiKey();
  if (!key) return;
  if (!configuredUid) await Purchases.configure({ apiKey: key, appUserID: uid });
  else await Purchases.logIn({ appUserID: uid });
  configuredUid = uid;
}

export async function logOutPurchases() {
  if (!isNativeApp() || !configuredUid) return;
  configuredUid = null;
  await Purchases.logOut();
}

/** 플랜별 월간 구독 패키지. 못 찾으면 null (대시보드에 아직 상품이 없거나 네이티브 앱이 아님). */
export async function planPackage(plan: PlanId): Promise<PurchasesPackage | null> {
  if (!isNativeApp() || !configuredUid) return null;
  const offerings = await Purchases.getOfferings();
  return offerings.all[plan]?.monthly ?? null;
}

export async function purchasePlan(aPackage: PurchasesPackage): Promise<CustomerInfo> {
  const result = await Purchases.purchasePackage({ aPackage });
  return result.customerInfo;
}

export async function restorePurchases(): Promise<CustomerInfo> {
  const result = await Purchases.restorePurchases();
  return result.customerInfo;
}

export async function currentCustomerInfo(): Promise<CustomerInfo | null> {
  if (!isNativeApp() || !configuredUid) return null;
  const result = await Purchases.getCustomerInfo();
  return result.customerInfo;
}

/** 활성 entitlement 중 가장 높은 등급 하나로 환산 (mega > premium > light > free). */
export function planFromCustomerInfo(info: CustomerInfo): PlanId | "free" {
  const active = info.entitlements.active;
  if (active.mega?.isActive) return "mega";
  if (active.premium?.isActive) return "premium";
  if (active.light?.isActive) return "light";
  return "free";
}
