"use client";
import { useEquippedCharacter } from "@/components/CharacterCompanion";

export default function AIAssistantPortrait() {
  const character = useEquippedCharacter();
  return <img src={character || "/ai-answer-robot.png"} alt="와기 AI 로봇" width={59} height={59} className="pointer-events-none absolute left-0 top-3 h-[48px] w-[48px] object-contain sm:h-[59px] sm:w-[59px]" />;
}
