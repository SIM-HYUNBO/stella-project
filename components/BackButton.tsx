"use client";
import type { ButtonHTMLAttributes } from "react";
import { useRouter } from "next/navigation";
import { navigateBack } from "@/lib/back-navigation";
export default function BackButton(props: Omit<ButtonHTMLAttributes<HTMLButtonElement>, "onClick">) {
  const router = useRouter();
  return <button type="button" aria-label="뒤로가기" {...props} onClick={() => navigateBack(router)} />;
}
