"use client";
import { Camera as UiCamera, CircleHelp as UiCircleHelp, Dice5 as UiDice5, Hand as UiHand, ListOrdered as UiListOrdered, Lock as UiLock, Music2 as UiMusic2, PartyPopper as UiPartyPopper, Pencil as UiPencil, Reply as UiReply, Sparkles as UiSparkles, Trash2 as UiTrash2 } from "lucide-react";
import InterfaceText from "@/components/InterfaceText";

import { useActiveChatUsers } from "@/components/ActiveChatUsers";
import { existingSenderCounts, type UnreadMessage } from "@/lib/unread-messages";

import { AppointmentCard, AppointmentLauncher } from "@/components/ChatAppointment";

import { ChevronLeft as BackIcon, Palette, Search } from "lucide-react";
import TextAvatar from "@/components/TextAvatar";
import { CosmeticName } from "@/components/PointCosmetics";
import PhotoAlbum from "@/components/PhotoAlbum";
import PendingPhotos, { PendingPhoto } from "@/components/PendingPhotos";
import { preparePhotoAlbum } from "@/lib/photo-album";
import ForwardBundle from "@/components/ForwardBundle";

import friendList from "./friend-list.module.css";

import { useChatDraft } from "@/app/hooks/useChatDraft";
import { addChatDocument as addDoc } from "@/lib/event-chat-document";
import { recordReviewAction } from "@/lib/review-activity-client";
import { useHiddenFriends } from "@/components/HiddenFriends";
import { apiFetch } from "@/lib/api-fetch";
import ChatListTime from "@/components/ChatListTime";
import { chatPreview, compareLatestChatTimes, type ChatListPreview } from "@/lib/chat-preview";
import { readHiddenChatMessages } from "@/lib/hidden-chat-messages";
import { dmConstraint, messageTimestamp } from "@/lib/dm-query";

import BubbleEntrance from "@/components/BubbleEntrance";
import BubbleEffectPicker from "@/components/BubbleEffectPicker";
import { BUBBLE_EFFECTS, type BubbleEffect } from "@/lib/bubble-effects";

import SpoilerMessage from "@/components/SpoilerMessage";
import SpoilerComposerNotice from "@/components/SpoilerComposerNotice";
import DrawingReplay from "@/components/DrawingReplay";
import { validDrawing, type DrawingStroke } from "@/lib/drawing-replay";

import plusMenuStyles from "@/components/ChatPlusMenu.module.css";

import StickerStudio from "@/components/StickerStudio";
import AnimatedSticker from "@/components/AnimatedSticker";
import type { CustomSticker, StickerVoice, StickerFace } from "@/lib/custom-stickers";

import useChatScroll from "@/app/hooks/useChatScroll";
import ChatScrollButton from "@/components/ChatScrollButton";
import chatJelly from "@/components/chat-jelly.module.css";
import { MessageDeleteCheckbox, MessageDeleteToolbar, useChatDeleteSelection } from "@/components/ChatDeleteSelection";

import { isEmojiOnly } from "@/lib/chat-emoji";

import chatCharacterBackground from "@/components/ChatCharacterBackground";
import { useEffect, useState, useRef, useCallback } from "react";
import { createPortal } from "react-dom";
import { useRouter, useSearchParams } from "next/navigation";
import PageContainer from "../../components/PageContainer";
import LinkPreview, { extractFirstUrl } from "../../components/LinkPreview";
import LoadingScreen from "../../components/LoadingScreen";
import DrawingCanvas from "@/components/DrawingCanvas";
import PhoneCallButton from "@/components/PhoneCallButton";
import { db } from "@/app/firebase";
import { watchAuthState } from "../authService";
import {
  collection,
  query,
  orderBy,
  onSnapshot,
  serverTimestamp,
  getDocs,
  getDoc,
  updateDoc,
  doc,
  setDoc,
  deleteDoc,
  where,
  arrayUnion,
} from "firebase/firestore";
import { usePushSubscription } from "@/app/hooks/usePushSubscription";

type ReplyTo = {
  id: string;
  from: string;
  content: string;
  type?: string;
  spoiler?: boolean;
};

type Message = {
  id: string;
  from: string;
  to: string;
  fromUid?: string;
  toUid?: string;
  content: string;
  type?: "text" | "image" | "sticker" | "audio" | "system" | "bundle" | "appointment";
  appointmentId?: string;
  bundle?: unknown;
  images?: string[];
  createdAt?: any;
  readBy?: string[];
  replyTo?: ReplyTo;
  reactions?: Record<string, string[]>;
  edited?: boolean;
  bubbleEffect?: string;
  spoiler?: boolean;
  drawingStrokes?: DrawingStroke[];
  stickerMotion?: string;
  stickerName?: string;
  stickerVoice?: StickerVoice;
  stickerFace?: StickerFace;
};

type User = {
  id: string;
  nickname: string;
  phone?: string;
  profileImage?: string | null;
  title?: string | null;
};

const TITLE_MAP: Record<string, { icon: string; name: string }> = {
  newcomer:    { icon: "🌱", name: "새싹" },
  talker:      { icon: "💬", name: "수다쟁이" },
  chatterer:   { icon: "🗣️", name: "채팅왕" },
  talkmaster:  { icon: "👑", name: "말왕" },
  talkgod:     { icon: "⚡", name: "말신" },
  friendly:    { icon: "🤝", name: "친화력 갑" },
  richfriend:  { icon: "💎", name: "친구부자" },
  popular:     { icon: "😎", name: "인싸" },
  partyperson: { icon: "🎉", name: "파티피플" },
  groupmaster: { icon: "🎪", name: "방장" },
  nightowl:    { icon: "🦉", name: "야행성" },
  legend:      { icon: "🌟", name: "레전드" },
};

const REACTION_EMOJIS = ["👍", "❤️", "😂", "😮", "😢"];
const is369 = (n: number) => String(n).split("").some((d) => d === "3" || d === "6" || d === "9");

function FireworksOverlay({ onClose }: { onClose: () => void }) {
  const cvs = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = cvs.current!;
    const ctx = c.getContext("2d")!;
    c.width = window.innerWidth;
    c.height = window.innerHeight;
    const COLORS = ["#ff453a","#ff9f0a","#ffd60a","#30d158","#40c8e0","#0a84ff","#bf5af2","#ff375f","#ff6b35","#ffffff","#ff2f92","#aaff00"];
    type P = { x:number;y:number;vx:number;vy:number;color:string;life:number;size:number };
    const ps: P[] = [];
    const burst = (bx:number, by:number) => {
      const c1 = COLORS[Math.floor(Math.random()*COLORS.length)];
      const c2 = COLORS[Math.floor(Math.random()*COLORS.length)];
      const n = 50 + Math.floor(Math.random()*20);
      for (let i=0;i<n;i++) {
        const a = (i/n)*Math.PI*2 + Math.random()*0.4;
        const sp = 3 + Math.random()*6;
        ps.push({x:bx,y:by,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp,color:i%2===0?c1:c2,life:70+Math.floor(Math.random()*40),size:2+Math.random()*3.5});
        ps.push({x:bx,y:by,vx:Math.cos(a)*sp*0.45,vy:Math.sin(a)*sp*0.45,color:"#ffffff",life:30+Math.floor(Math.random()*25),size:1});
      }
    };
    const POS=[[.13,.18],[.32,.12],[.52,.08],[.74,.15],[.88,.22],[.06,.42],[.5,.35],[.9,.4],[.22,.58],[.72,.52],[.12,.75],[.43,.78],[.65,.7],[.85,.78],[.5,.52],[.3,.35],[.7,.3]];
    const timers: ReturnType<typeof setTimeout>[] = [];
    POS.forEach(([px,py],i) => {
      const t1 = setTimeout(() => burst(px*c.width, py*c.height), i*140);
      const t2 = setTimeout(() => burst(px*c.width+(Math.random()-.5)*70, py*c.height+(Math.random()-.5)*70), i*140+500);
      timers.push(t1,t2);
    });
    let raf:number;
    const draw = () => {
      ctx.fillStyle="rgba(0,0,0,0.13)";
      ctx.fillRect(0,0,c.width,c.height);
      for (let i=ps.length-1;i>=0;i--) {
        const p=ps[i];
        p.x+=p.vx; p.y+=p.vy;
        p.vy+=0.07; p.vx*=0.985; p.vy*=0.985;
        p.life--;
        if(p.life<=0){ps.splice(i,1);continue;}
        ctx.globalAlpha=Math.min(1,p.life/70);
        ctx.fillStyle=p.color;
        ctx.beginPath();
        ctx.arc(p.x,p.y,p.size,0,Math.PI*2);
        ctx.fill();
      }
      ctx.globalAlpha=1;
      raf=requestAnimationFrame(draw);
    };
    raf=requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(raf); timers.forEach(clearTimeout); };
  }, []);
  return (
    <div className="fixed inset-0 z-[300]" onClick={onClose}>
      <canvas ref={cvs} className="absolute inset-0 w-full h-full" />
      <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none select-none" style={{animation:"fw-pop 0.7s 0.4s ease both",opacity:0}}>
        <div style={{fontSize:88,lineHeight:1}}><UiSparkles aria-hidden="true" className="inline-block h-[1em] w-[1em] shrink-0 align-[-0.12em]" /></div>
        <p style={{fontSize:68,fontWeight:900,color:"#fff",marginTop:14,textShadow:"0 0 40px #ffd60a,0 0 80px #ff9f0a,0 0 120px #ff453a"}}>1000!</p>
        <p style={{fontSize:20,fontWeight:800,color:"#ffd60a",marginTop:12}}><UiPartyPopper aria-hidden="true" className="inline-block h-[1em] w-[1em] shrink-0 align-[-0.12em]" /> 천 번 돌파! <UiPartyPopper aria-hidden="true" className="inline-block h-[1em] w-[1em] shrink-0 align-[-0.12em]" /></p>
        <p style={{fontSize:12,color:"rgba(255,255,255,0.4)",marginTop:36}}>탭해서 닫기</p>
      </div>
      <style>{`@keyframes fw-pop{from{transform:scale(0) rotate(-12deg);opacity:0}60%{transform:scale(1.12) rotate(3deg)}to{transform:scale(1) rotate(0deg);opacity:1}}`}</style>
    </div>
  );
}

const FORTUNES = [
  { emoji: "🌟", title: "대길!", text: "오늘은 뭘 해도 잘 풀리는 날이에요! 주저하지 말고 도전해보세요." },
  { emoji: "💕", title: "연애운 UP", text: "좋아하는 사람에게 먼저 연락해봐요. 오늘은 인연이 깊어지는 날이에요." },
  { emoji: "💸", title: "금전운 UP", text: "예상치 못한 곳에서 행운이 들어올 수 있어요. 지갑을 열어두세요!" },
  { emoji: "😴", title: "오늘은 쉬어요", text: "무리하지 말고 푹 쉬는 날이에요. 충전이 곧 실력이에요." },
  { emoji: "🤝", title: "인연운 UP", text: "오늘 만나는 사람과 깊은 인연이 생길지도 몰라요. 따뜻하게 대해보세요." },
  { emoji: "⚡", title: "에너지 충만", text: "오늘은 평소보다 두 배 에너지가 넘쳐요! 미뤘던 일을 해치워봐요." },
  { emoji: "🌧️", title: "조심의 날", text: "작은 실수가 큰 결과를 만들 수 있어요. 오늘은 신중하게 행동해요." },
  { emoji: "🎯", title: "집중력 MAX", text: "오늘은 놀라운 집중력을 발휘하는 날이에요. 공부나 업무에 딱 좋아요." },
  { emoji: "🍀", title: "행운의 날", text: "숫자 3이 오늘의 행운 번호예요. 세 번째 선택을 믿어보세요." },
  { emoji: "🥱", title: "평범한 날", text: "특별한 일은 없지만... 평범함도 행복이에요. 소소한 것에 감사해봐요." },
  { emoji: "🔥", title: "불꽃 같은 날", text: "열정이 불타오르는 날이에요! 하고 싶은 걸 마음껏 표현해봐요." },
  { emoji: "🌈", title: "반전 대길", text: "오전에 안 풀려도 오후에 기분 좋은 일이 생길 거예요. 포기하지 마요!" },
];

function SwipeUserItem({
  u,
  isActive,
  isBlocked,
  isHidden,
  isMuted,
  isFavorite,
  lastMessage,
  lastMessageTime,
  unreadCount,
  onClick,
  onBlock,
  onHide,
  onMute,
  onFavorite,
}: any) {
  const LEFT_WIDTH = 72;   // 즐겨찾기 (왼→오 슬라이드)
  const RIGHT_WIDTH = 180; // 알림·숨기기·차단 (오→왼 슬라이드)

  const [offset, setOffset] = useState(0);
  const [side, setSide] = useState<"none" | "left" | "right">("none");

  const startX = useRef(0);
  const isDragging = useRef(false);
  const currentOffset = useRef(0);

  const closePanel = () => { setOffset(0); setSide("none"); currentOffset.current = 0; };

  const onMoveStart = (clientX: number) => {
    startX.current = clientX - offset;
    isDragging.current = true;
  };

  const onMove = (clientX: number) => {
    if (!isDragging.current) return;
    const raw = clientX - startX.current;
    const clamped = Math.min(LEFT_WIDTH, Math.max(-RIGHT_WIDTH, raw));
    setOffset(clamped);
    currentOffset.current = clamped;
  };

  const onMoveEnd = () => {
    if (!isDragging.current) return;
    isDragging.current = false;
    const o = currentOffset.current;
    if (side === "none") {
      if (o > 30)  { setOffset(LEFT_WIDTH);   setSide("left"); }
      else if (o < -50) { setOffset(-RIGHT_WIDTH); setSide("right"); }
      else { setOffset(0); }
    } else if (side === "left") {
      if (o < 20) { setOffset(0); setSide("none"); }
      else { setOffset(LEFT_WIDTH); }
    } else {
      if (o > -50) { setOffset(0); setSide("none"); }
      else { setOffset(-RIGHT_WIDTH); }
    }
  };

  return (
    <div className={`${friendList.frame} relative overflow-hidden`}>
      {/* 왼쪽 패널 — 즐겨찾기 (왼→오 슬라이드) */}
      <div className="absolute left-0 top-0 h-full flex" style={{ width: LEFT_WIDTH }}>
        <button
          onClick={(e) => { e.stopPropagation(); onFavorite(); closePanel(); }}
          className={`w-full flex flex-col items-center justify-center gap-1 text-white text-[10px] font-bold ${isFavorite ? "bg-sky-500" : "bg-amber-400"}`}
        >
          <svg width="17" height="17" viewBox="0 0 24 24" fill={isFavorite ? "white" : "none"} stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
          </svg>
          <span>{isFavorite ? "해제" : "즐겨찾기"}</span>
        </button>
      </div>

      {/* 오른쪽 패널 — 알림·숨기기·차단 (오→왼 슬라이드) */}
      <div className="absolute right-0 top-0 h-full flex" style={{ width: RIGHT_WIDTH }}>
        {/* 알림 */}
        <button
          onClick={(e) => { e.stopPropagation(); onMute(); closePanel(); }}
          className={`flex-1 flex flex-col items-center justify-center gap-1 text-white text-[10px] font-bold ${isMuted ? "bg-sky-500" : "bg-gray-400"}`}
        >
          {isMuted ? (
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
              <path d="M13.73 21a2 2 0 0 1-3.46 0" />
            </svg>
          ) : (
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M13.73 21a2 2 0 0 1-3.46 0" />
              <path d="M18.63 13A17.89 17.89 0 0 1 18 8" />
              <path d="M6.26 6.26A5.86 5.86 0 0 0 6 8c0 7-3 9-3 9h14" />
              <path d="M18 8a6 6 0 0 0-9.33-4.99" />
              <line x1="1" y1="1" x2="23" y2="23" />
            </svg>
          )}
          <span>{isMuted ? "알림켜기" : "알림끄기"}</span>
        </button>
        {/* 숨기기 */}
        <button
          onClick={(e) => { e.stopPropagation(); onHide(); closePanel(); }}
          className={`flex-1 flex flex-col items-center justify-center gap-1 text-white text-[10px] font-bold ${isHidden ? "bg-sky-300" : "bg-slate-400"}`}
        >
          {isHidden ? (
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
              <circle cx="12" cy="12" r="3" />
            </svg>
          ) : (
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
              <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
              <line x1="1" y1="1" x2="23" y2="23" />
            </svg>
          )}
          <span>{isHidden ? "보이기" : "숨기기"}</span>
        </button>
        {/* 차단 */}
        <button
          onClick={(e) => { e.stopPropagation(); onBlock(); closePanel(); }}
          className={`flex-1 flex flex-col items-center justify-center gap-1 text-white text-[10px] font-bold ${isBlocked ? "bg-emerald-500" : "bg-red-400"}`}
        >
          {isBlocked ? (
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
              <circle cx="8.5" cy="7" r="4" />
              <polyline points="17 11 19 13 23 9" />
            </svg>
          ) : (
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
              <circle cx="8.5" cy="7" r="4" />
              <line x1="18" y1="8" x2="23" y2="13" />
              <line x1="23" y1="8" x2="18" y2="13" />
            </svg>
          )}
          <span>{isBlocked ? "차단해제" : "차단"}</span>
        </button>
      </div>

      <div
        className={`${friendList.surface} ${isActive ? friendList.active : ""} relative z-10 px-3 py-3 cursor-pointer transition`}
        style={{
          transform: `translateX(${offset}px)`,
          transition: isDragging.current ? "none" : "transform .25s ease",
        }}
        onMouseDown={(e) => onMoveStart(e.clientX)}
        onMouseMove={(e) => onMove(e.clientX)}
        onMouseUp={onMoveEnd}
        onMouseLeave={onMoveEnd}
        onTouchStart={(e) => onMoveStart(e.touches[0].clientX)}
        onTouchMove={(e) => onMove(e.touches[0].clientX)}
        onTouchEnd={onMoveEnd}
        onClick={() => {
          if (side !== "none") { closePanel(); }
          else if (offset === 0) { onClick(); }
        }}
      >
        <div className="flex items-center gap-3">
          <div className="relative shrink-0">
            <TextAvatar nickname={u.nickname} profileImage={u.profileImage} size={44} />
          </div>

          <div className="flex-1 min-w-0">
            <div className="font-semibold text-gray-800 truncate">
              <CosmeticName nickname={u.nickname} />
            </div>

            <div className="text-xs text-gray-400 truncate">
              {lastMessage || "대화 없음"}
            </div>
          </div>

          {unreadCount > 0 && (
            <div className="min-w-[22px] h-[22px] px-1 rounded-full bg-red-500 text-white text-xs flex items-center justify-center font-bold shadow">
              {unreadCount > 99 ? "99+" : unreadCount}
            </div>
          )}
          <ChatListTime timestamp={lastMessageTime} />
        </div>
      </div>
    </div>
  );
}

const THEMES = [
  { id: "sky",    blob1: "#bae6fd", blob2: "#e0f2fe", blob3: "#dbeafe", bg: "#f0f9ff" },
  { id: "violet", blob1: "#ddd6fe", blob2: "#ede9fe", blob3: "#fae8ff", bg: "#faf5ff" },
  { id: "pink",   blob1: "#fbcfe8", blob2: "#fce7f3", blob3: "#fdf2f8", bg: "#fdf2f8" },
  { id: "mint",   blob1: "#a7f3d0", blob2: "#d1fae5", blob3: "#ecfdf5", bg: "#f0fdf4" },
  { id: "peach",  blob1: "#fed7aa", blob2: "#ffedd5", blob3: "#fff7ed", bg: "#fff7ed" },
];
const ACCENT: Record<string, { from: string; to: string; shadow: string; ring: string }> = {
  sky:    { from: "#38bdf8", to: "#6366f1", shadow: "rgba(56,189,248,0.35)",  ring: "#bae6fd" },
  violet: { from: "#a78bfa", to: "#ec4899", shadow: "rgba(167,139,250,0.35)", ring: "#ddd6fe" },
  pink:   { from: "#f472b6", to: "#fb923c", shadow: "rgba(244,114,182,0.35)", ring: "#fbcfe8" },
  mint:   { from: "#34d399", to: "#06b6d4", shadow: "rgba(52,211,153,0.35)",  ring: "#a7f3d0" },
  peach:  { from: "#fb923c", to: "#f43f5e", shadow: "rgba(251,146,60,0.35)",  ring: "#fed7aa" },
};

export default function Chat() {
  const hidden = useHiddenFriends();
  const router = useRouter();
  const searchParams = useSearchParams();

  const [nickname, setNickname] = useState<string | null>(null);
  const [uid, setUid] = useState<string | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [friendRequests, setFriendRequests] = useState<any[]>([]);

  const [users, setUsers] = useState<User[]>([]);
  const [currentChatUser, setCurrentChatUser] =
    useState<User | null>(null);
  const openDmId = currentChatUser?.id;
  useEffect(() => {
    if (openDmId) recordReviewAction("directOpen", "completed");
  }, [openDmId]);

  const [messages, setMessages] = useState<Message[]>([]);

  const { input, setInput, clearSentDraft } = useChatDraft("dm", uid, currentChatUser?.id);
  const [isSending, setIsSending] = useState(false);
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);
  const [activeTheme, setActiveTheme] = useState("sky");
  const [showThemePicker, setShowThemePicker] = useState(false);
  const [hlSel, setHlSel] = useState({ start: 0, end: 0 });
  const [hlColor, setHlColor] = useState("y");
  const [showHlPicker, setShowHlPicker] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [pendingAudio, setPendingAudio] = useState<{ blob: Blob; url: string } | null>(null);
  const [sendingAudio, setSendingAudio] = useState(false);

  const [blocked, setBlocked] = useState<any[]>([]);
  const [hiddenDocs, setHiddenDocs] = useState<Record<string, string>>({});
  const [mutedDocs, setMutedDocs] = useState<Record<string, string>>({});
  const [favoriteDocs, setFavoriteDocs] = useState<Record<string, string>>({});


  const people = useActiveChatUsers();
  const [unreadMessages, setUnreadMessages] = useState<UnreadMessage[]>([]);
  const unreadCounts = existingSenderCounts(unreadMessages, nickname || "", people);

  const [showUserSearch, setShowUserSearch] = useState(false);
  const [userSearch, setUserSearch] = useState("");
  const [lastMessages, setLastMessages] = useState<
    Record<string, ChatListPreview>
  >({});

  const [replyTo, setReplyTo] = useState<ReplyTo | null>(null);
    const [friendIds, setFriendIds] = useState<Set<string>>(new Set());

  const [peerTyping, setPeerTyping] = useState(false);
  const [showMsgSearch, setShowMsgSearch] = useState(false);
  const [msgSearch, setMsgSearch] = useState("");
  useEffect(() => {
    setShowMsgSearch(false);
    setMsgSearch("");
  }, [currentChatUser?.id]);


  const [imgUploading, setImgUploading] = useState(false);
  const [pendingImages, setPendingImages] = useState<PendingPhoto[]>([]);
  const photoSendLock = useRef(false);
  const pendingPhotosRef = useRef<PendingPhoto[]>([]);
  pendingPhotosRef.current = pendingImages;
  useEffect(() => () => { pendingPhotosRef.current.forEach(p => URL.revokeObjectURL(p.previewUrl)); }, []);
  const [sendingImage, setSendingImage] = useState(false);

  const [isMobile, setIsMobile] = useState(false);

  const [ctxMenu, setCtxMenu] = useState<any>(null);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const imageInputRef = useRef<HTMLInputElement>(null);
  const msgInputRef = useRef<HTMLInputElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<any>(null);

  const typingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null
  );


  const nicknameRef = useRef<string | null>(null);

  const [showPlusMenu, setShowPlusMenu] = useState(false);
  const [showHeaderMenu, setShowHeaderMenu] = useState(false);
  const [isDictating, setIsDictating] = useState(false);
  const [showDrawCanvas, setShowDrawCanvas] = useState(false);
  const [showStickerStudio, setShowStickerStudio] = useState(false);
  const [spoilerMode, setSpoilerMode] = useState(false);
  const [selectedEffect, setSelectedEffect] = useState<BubbleEffect>("none");
  const [showEffectPicker, setShowEffectPicker] = useState(false);
  useEffect(() => { setSelectedEffect("none"); setShowEffectPicker(false); }, [currentChatUser?.id]);
  useEffect(() => setSpoilerMode(false), [currentChatUser?.id]);
  const recognitionRef = useRef<any>(null);
  const [showSpecialMenu, setShowSpecialMenu] = useState(false);
  const [wordGame, setWordGame] = useState<{ active: boolean; lastWord: string; lastChar: string; lastPlayer: string; startedBy: string } | null>(null);
  const [showFortune, setShowFortune] = useState(false);
  const [fortuneIdx, setFortuneIdx] = useState(0);
  const [fortuneSpinning, setFortuneSpinning] = useState(false);
  const [selectedFortune, setSelectedFortune] = useState<typeof FORTUNES[0] | null>(null);
  const fortuneIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const [chosungGame, setChosungGame] = useState<{ active: boolean; consonants: string; answer: string; startedBy: string; solved: boolean; solvedBy?: string } | null>(null);
  const [showChosungSetup, setShowChosungSetup] = useState(false);
  const [chosungConsonants, setChosungConsonants] = useState("");
  const [chosungAnswer, setChosungAnswer] = useState("");
  const [game369, setGame369] = useState<{ active: boolean; currentNumber: number; lastPlayer: string; startedBy: string } | null>(null);
  const [showFireworks, setShowFireworks] = useState(false);
  const [editingMsgId, setEditingMsgId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState("");

  const { isBlocked: pushBlocked } =
    usePushSubscription(nickname);

  useEffect(() => {
    const globalTheme = localStorage.getItem("globalChatTheme") || "sky";
    if (!currentChatUser?.id) { setActiveTheme(globalTheme); return; }
    const saved = localStorage.getItem(`chatTheme_1on1_${currentChatUser.id}`);
    setActiveTheme(THEMES.find(t => t.id === saved) ? saved! : globalTheme);
  }, [currentChatUser?.id]);

  useEffect(() => {
    nicknameRef.current = nickname;
  }, [nickname]);

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 768);

    check();

    window.addEventListener("resize", check);

    return () => window.removeEventListener("resize", check);
  }, []);

  useEffect(() => {
    const unsub = watchAuthState(async (user) => {
      setAuthReady(true);
      if (user) {
        const snap = await getDoc(doc(db, "users", user.uid));
        setNickname(snap.exists() ? (snap.data().nickname || "유저") : (user.displayName || "유저"));
        setUid(user.uid);
      } else {
        router.replace("/login");
      }
    });
    return () => unsub();
  }, []);

  /* 친구 요청 수신 리스너 */
  useEffect(() => {
    if (!uid) return;
    const q = query(
      collection(db, "friend_requests"),
      where("to", "==", uid),
      where("status", "==", "pending")
    );
    return onSnapshot(q, (snap) => {
      const list: any[] = [];
      snap.forEach((d) => list.push({ id: d.id, ...d.data() }));
      setFriendRequests(list);
    });
  }, [uid]);

  useEffect(() => {
    if (!nickname) return;

    const fetchUsers = async () => {
      const snap = await getDocs(collection(db, "users"));

      const list: User[] = [];

      snap.docs.forEach((d) => {
        const data = d.data();

        list.push({
          id: d.id,
          nickname: data.nickname,
          phone: typeof data.phone === "string" ? data.phone : undefined,
          profileImage: data.profileImage ?? null,
          title: data.title ?? null,
        });
      });

      const filtered = list.filter((u) => u.nickname !== nickname);
      filtered.sort((a, b) => (a.nickname ?? "").localeCompare(b.nickname ?? "", "ko"));
      setUsers(filtered);

      const openNickname = searchParams.get("open");
      if (openNickname) {
        const target = filtered.find((u) => u.nickname === openNickname);
        if (target) setCurrentChatUser(target);
      }
    };

    fetchUsers();
  }, [nickname]);

  useEffect(() => {
    if (!nickname) return;

    const q = query(
      collection(db, "blocked"),
      where("user_id", "==", nickname)
    );

    return onSnapshot(q, (snap) => {
      const list: any[] = [];

      snap.forEach((d) => {
        list.push({
          id: d.id,
          ...d.data(),
        });
      });

      setBlocked(list);
    });
  }, [nickname]);

  useEffect(() => {
    if (!uid) return;
    const q = query(collection(db, "hidden"), where("user_id", "==", uid));
    return onSnapshot(q, (snap) => {
      const docs: Record<string, string> = {};
      snap.forEach((d) => { const tuid = d.data().target_uid; if (tuid) docs[tuid] = d.id; });
      setHiddenDocs(docs);
    });
  }, [uid]);

  useEffect(() => {
    if (!uid) return;
    const q = query(collection(db, "muted"), where("user_id", "==", uid));
    return onSnapshot(q, (snap) => {
      const docs: Record<string, string> = {};
      snap.forEach((d) => { const tuid = d.data().target_uid; if (tuid) docs[tuid] = d.id; });
      setMutedDocs(docs);
    });
  }, [uid]);

  useEffect(() => {
    if (!uid) return;
    const q = query(collection(db, "favorites"), where("user_id", "==", uid));
    return onSnapshot(q, (snap) => {
      const docs: Record<string, string> = {};
      snap.forEach((d) => { const tuid = d.data().target_uid; if (tuid) docs[tuid] = d.id; });
      setFavoriteDocs(docs);
    });
  }, [uid]);

  /* 친구 목록 — friends 컬렉션은 { users: [uid1, uid2] } 구조 */
  useEffect(() => {
    if (!uid) return;

    const q = query(collection(db, "friends"), where("users", "array-contains", uid));
    const unsub = onSnapshot(q, async (snap) => {
      const nickSet = new Set<string>();
      for (const d of snap.docs) {
        const data = d.data();
        const friendUid = (data.users as string[]).find((u) => u !== uid);
        if (!friendUid) continue;
        // users 컬렉션에서 닉네임 찾기
        const found = users.find((u) => u.id === friendUid);
        if (found) {
          nickSet.add(found.nickname);
        } else {
          const uSnap = await getDocs(query(collection(db, "users"), where("__name__", "==", friendUid)));
          uSnap.forEach((ud) => nickSet.add(ud.data().nickname));
        }
      }
      setFriendIds(nickSet);
    });

    return () => unsub();
  }, [uid, users]);

  const peerKey = JSON.stringify(users.map(({ id, nickname }) => ({ id, nickname })));

  // 1:1 목록에 읽지 않은 메시지 수와 마지막 대화 표시
  useEffect(() => {
    if (!nickname || !uid) return;
    const peers: Pick<User, "id" | "nickname">[] = JSON.parse(peerKey);
    const byUid = new Map(peers.map(peer => [peer.id, peer]));
    const byName = new Map(peers.map(peer => [peer.nickname, peer]));
    const identity = [["to", nickname], ["from", nickname], ["toUid", uid], ["fromUid", uid]] as const;
    const snapshots = new Map<string, import("firebase/firestore").QueryDocumentSnapshot[]>();
    const unsubscribe = identity.map(([field, value]) =>
      onSnapshot(query(collection(db, "messages"), where(field, "==", value)), snapshot => {
        snapshots.set(field, snapshot.docs);
        if (field === "to") setUnreadMessages(snapshot.docs.map(doc => doc.data() as UnreadMessage));
        updatePreviews();
      }),
    );
    function updatePreviews() {
      const pendingTime = Date.now();
      const latest: Record<string, { time: number; id: string; preview: string }> = {};
      const hiddenByPeer = new Map<string, Set<string>>();
      for (const documents of Array.from(snapshots.values())) {
        for (const doc of documents) {
          const message = doc.data();
          const sent = message.fromUid ? message.fromUid === uid : message.from === nickname;
          const received = message.toUid ? message.toUid === uid : message.to === nickname;
          if (!sent && !received) continue;
          const peerUid = sent ? message.toUid : message.fromUid;
          const peer = peerUid ? byUid.get(peerUid) : byName.get(sent ? message.to : message.from);
          if (!peer) continue;
          const hiddenIds = hiddenByPeer.get(peer.id) ?? readHiddenChatMessages("messages", JSON.stringify([uid, peer.nickname]));
          hiddenByPeer.set(peer.id, hiddenIds);
          if (hiddenIds.has(doc.id)) continue;
          const time = messageTimestamp(message.createdAt, pendingTime);
          const previous = latest[peer.id];
          if (!previous || time > previous.time || (time === previous.time && doc.id > previous.id)) {
            latest[peer.id] = { time, id: doc.id, preview: chatPreview(message) };
          }
        }
      }
      setLastMessages(latest);
    }
    window.addEventListener("wagie:hidden-chat-messages", updatePreviews);
    window.addEventListener("storage", updatePreviews);
    return () => {
      unsubscribe.forEach(stop => stop());
      window.removeEventListener("wagie:hidden-chat-messages", updatePreviews);
      window.removeEventListener("storage", updatePreviews);
    };
  }, [nickname, uid, peerKey]);

  useEffect(() => {
    if (!currentChatUser || !nickname) {
      setPeerTyping(false);
      return;
    }

    const key = `${currentChatUser.nickname}_to_${nickname}`;

    return onSnapshot(doc(db, "typing", key), (snap) => {
      if (!snap.exists()) {
        setPeerTyping(false);
        return;
      }

      const data = snap.data();

      const updated = data.updatedAt?.toDate?.();

      const isRecent =
        updated && Date.now() - updated.getTime() < 5000;

      setPeerTyping(data.isTyping && isRecent);
    }, () => { setPeerTyping(false); });
  }, [currentChatUser, nickname]);

  // 끝말잇기 게임 상태 구독
  const wordGameKey = nickname && currentChatUser
    ? [nickname, currentChatUser.nickname].sort().join("___")
    : null;

  useEffect(() => {
    if (!wordGameKey) { setWordGame(null); return; }
    const unsub = onSnapshot(doc(db, "wordgame_1v1", wordGameKey), (snap) => {
      if (!snap.exists()) { setWordGame(null); return; }
      setWordGame(snap.data() as any);
    }, () => setWordGame(null));
    return () => unsub();
  }, [wordGameKey]);

  useEffect(() => {
    if (!wordGameKey) { setChosungGame(null); return; }
    return onSnapshot(doc(db, "chosunggame_1v1", wordGameKey), (snap) => {
      setChosungGame(snap.exists() ? snap.data() as any : null);
    }, () => setChosungGame(null));
  }, [wordGameKey]);

  useEffect(() => {
    if (!wordGameKey) { setGame369(null); return; }
    return onSnapshot(doc(db, "game369_1v1", wordGameKey), (snap) => {
      const data = snap.exists() ? snap.data() as any : null;
      setGame369(data);
      if (data?.currentNumber === 1000) setShowFireworks(true);
    }, () => setGame369(null));
  }, [wordGameKey]);

  useEffect(() => {
    if (!showFireworks) return;
    const t = setTimeout(() => setShowFireworks(false), 8000);
    return () => clearTimeout(t);
  }, [showFireworks]);

  useEffect(() => {
    if (!currentChatUser || !nickname || !uid || !hidden.visible(currentChatUser.id, currentChatUser.nickname)) return;

    const q = query(
      collection(db, "messages"),
      dmConstraint(uid, nickname, currentChatUser.id, currentChatUser.nickname)
    );

    const unsub = onSnapshot(q, async (snap) => {
      const msgs: Message[] = [];


      const pendingTime = Date.now();
      const ordered = [...snap.docs].sort((a, b) => messageTimestamp(a.data().createdAt, pendingTime) - messageTimestamp(b.data().createdAt, pendingTime));
      for (const d of ordered) {
        const data = d.data();

        const m: Message = {
          id: d.id,
          from: data.from,
          to: data.to,
          fromUid: data.fromUid,
          toUid: data.toUid,
          content: data.content,
          type: data.type || "text",
          appointmentId: data.appointmentId,
          bubbleEffect: data.bubbleEffect,
          spoiler: data.spoiler === true,
          drawingStrokes: data.drawingStrokes,
          stickerMotion: data.stickerMotion,
          stickerName: data.stickerName,
          stickerVoice: data.stickerVoice,
          stickerFace: data.stickerFace,
          bundle: data.bundle,
          images: data.images,
          createdAt: data.createdAt,
          readBy: data.readBy || [],
          replyTo: data.replyTo,
          reactions: data.reactions || {},
          edited: data.edited || false,
        };

        // UID가 있으면 UID로, 없으면 닉네임으로 매칭 (어느 한쪽만 있어도 처리)
        const senderIsMe = m.fromUid ? m.fromUid === uid : m.from === nickname;
        const recipientIsPartner = m.toUid ? m.toUid === currentChatUser.id : m.to === currentChatUser.nickname;
        const senderIsPartner = m.fromUid ? m.fromUid === currentChatUser.id : m.from === currentChatUser.nickname;
        const recipientIsMe = m.toUid ? m.toUid === uid : m.to === nickname;

        const isMyChat = (senderIsMe && recipientIsPartner) || (senderIsPartner && recipientIsMe);

        if (!isMyChat) continue;

        if (
          m.from !== nickname &&
          !m.readBy?.includes(nickname)
        ) {
          await updateDoc(doc(db, "messages", m.id), {
            readBy: arrayUnion(nickname),
          });
          window.dispatchEvent(new Event("wagie:messages-read"));

          m.readBy = [...(m.readBy || []), nickname];
        }

        msgs.push(m);
      }

      setMessages(msgs);

    });

    return () => unsub();
  }, [currentChatUser, nickname, uid, hidden.ready, hidden.ids, hidden.names]);

  const updateTyping = useCallback(
    async (isTyping: boolean) => {
      if (!nicknameRef.current || !currentChatUser) return;

      const key = `${nicknameRef.current}_to_${currentChatUser.nickname}`;

      try {
        await setDoc(doc(db, "typing", key), {
          from: nicknameRef.current,
          to: currentChatUser.nickname,
          isTyping,
          updatedAt: serverTimestamp(),
        });
      } catch { /* 타이핑 표시 실패는 무시 */ }
    },
    [currentChatUser]
  );

  const startDictation = () => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) { alert("이 브라우저는 받아쓰기를 지원하지 않아요. Chrome을 사용해주세요."); return; }
    if (isDictating) { recognitionRef.current?.stop(); return; }
    let finalText = "";
    const recognition = new SR();
    recognition.lang = "ko-KR";
    recognition.interimResults = true;
    recognition.continuous = true;
    recognition.onstart = () => setIsDictating(true);
    recognition.onend = () => setIsDictating(false);
    recognition.onerror = (e: any) => {
      setIsDictating(false);
      if (e.error === "not-allowed") alert("마이크 권한이 없어요. 브라우저 설정에서 마이크를 허용해주세요.");
      else if (e.error !== "aborted" && e.error !== "no-speech") alert(`받아쓰기 오류: ${e.error}`);
    };
    recognition.onresult = (e: any) => {
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) finalText += e.results[i][0].transcript;
        else interim += e.results[i][0].transcript;
      }
      setInput(finalText + interim);
    };
    recognition.start();
    recognitionRef.current = recognition;
    setShowPlusMenu(false);
  };

  const startWordGame = async () => {
    if (!wordGameKey || !nickname || !currentChatUser) return;
    setShowSpecialMenu(false);
    await setDoc(doc(db, "wordgame_1v1", wordGameKey), {
      active: true, lastWord: "", lastChar: "", lastPlayer: "", startedBy: nickname,
    });
    await addDoc(collection(db, "messages"), {
      from: nickname, to: currentChatUser.nickname,
      content: `🎮 ${nickname}님이 끝말잇기를 시작했어요! 먼저 단어를 입력하세요.`,
      type: "system", createdAt: serverTimestamp(),
    });
  };

  const endWordGame = async (reason?: string) => {
    if (!wordGameKey || !nickname || !currentChatUser) return;
    await setDoc(doc(db, "wordgame_1v1", wordGameKey), {
      active: false, lastWord: "", lastChar: "", lastPlayer: "", startedBy: "",
    });
    if (reason) {
      await addDoc(collection(db, "messages"), {
        from: nickname, to: currentChatUser.nickname,
        content: reason, type: "system", createdAt: serverTimestamp(),
      });
    }
  };

  const openFortune = () => {
    setShowSpecialMenu(false);
    setShowFortune(true);
    setFortuneSpinning(true);
    setSelectedFortune(null);
    let idx = 0;
    fortuneIntervalRef.current = setInterval(() => {
      idx = (idx + 1) % FORTUNES.length;
      setFortuneIdx(idx);
    }, 80);
    setTimeout(() => {
      if (fortuneIntervalRef.current) clearInterval(fortuneIntervalRef.current);
      const final = Math.floor(Math.random() * FORTUNES.length);
      setFortuneIdx(final);
      setSelectedFortune(FORTUNES[final]);
      setFortuneSpinning(false);
    }, 1800);
  };

  const openChosungSetup = () => { setShowSpecialMenu(false); setShowChosungSetup(true); };
  const submitChosung = async () => {
    if (!chosungConsonants.trim() || !chosungAnswer.trim() || !wordGameKey || !nickname || !currentChatUser) return;
    setShowChosungSetup(false);
    await setDoc(doc(db, "chosunggame_1v1", wordGameKey), {
      active: true, consonants: chosungConsonants.trim(), answer: chosungAnswer.trim(), startedBy: nickname, solved: false,
    });
    await addDoc(collection(db, "messages"), {
      from: nickname, to: currentChatUser.nickname,
      content: `❓ 초성 퀴즈! 힌트: 【 ${chosungConsonants.trim()} 】 무슨 단어일까요?`,
      type: "system", createdAt: serverTimestamp(),
    });
    setChosungConsonants(""); setChosungAnswer("");
  };
  const endChosungGame = async (msg?: string) => {
    if (!wordGameKey || !nickname || !currentChatUser) return;
    await setDoc(doc(db, "chosunggame_1v1", wordGameKey), { active: false, consonants: "", answer: "", startedBy: "", solved: false });
    if (msg) await addDoc(collection(db, "messages"), { from: nickname, to: currentChatUser.nickname, content: msg, type: "system", createdAt: serverTimestamp() });
  };

  const start369 = async () => {
    if (!wordGameKey || !nickname || !currentChatUser) return;
    setShowSpecialMenu(false);
    await setDoc(doc(db, "game369_1v1", wordGameKey), { active: true, currentNumber: 0, lastPlayer: "", startedBy: nickname });
    await addDoc(collection(db, "messages"), {
      from: nickname, to: currentChatUser.nickname,
      content: `🔢 ${nickname}님이 369 게임을 시작했어요! 1부터 차례로 세고 3·6·9가 들어간 숫자는 👏로 치세요.`,
      type: "system", createdAt: serverTimestamp(),
    });
  };
  const end369 = async (msg: string) => {
    if (!wordGameKey || !nickname || !currentChatUser) return;
    await setDoc(doc(db, "game369_1v1", wordGameKey), { active: false, currentNumber: 0, lastPlayer: "", startedBy: "" });
    await addDoc(collection(db, "messages"), { from: nickname, to: currentChatUser.nickname, content: msg, type: "system", createdAt: serverTimestamp() });
  };
  const sendClap = async () => {
    if (!game369?.active || !wordGameKey || !nickname || !currentChatUser) return;
    const expected = game369.currentNumber + 1;
    const claps = String(expected).split("").filter(d => "369".includes(d)).length || 1;
    await setDoc(doc(db, "game369_1v1", wordGameKey), { active: true, currentNumber: expected, lastPlayer: nickname, startedBy: game369.startedBy });
    await addDoc(collection(db, "messages"), { from: nickname, to: currentChatUser.nickname, content: "👏".repeat(claps), type: "text", createdAt: serverTimestamp(), readBy: [nickname] });
  };

  const drawLots = async () => {
    if (!nickname || !currentChatUser) return;
    setShowSpecialMenu(false);
    const candidates = [nickname, currentChatUser.nickname];
    const winner = candidates[Math.floor(Math.random() * candidates.length)];
    await addDoc(collection(db, "messages"), {
      from: nickname, to: currentChatUser.nickname,
      content: `🎰 제비뽑기 결과: 🎉 ${winner}님이 당첨됐어요!`,
      type: "system", createdAt: serverTimestamp(),
    });
  };

  const handleInputChange = (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    setInput(e.target.value);
    if (e.target.value.trim()) setShowSpecialMenu(false);

    updateTyping(true);

    if (typingTimerRef.current) {
      clearTimeout(typingTimerRef.current);
    }

    typingTimerRef.current = setTimeout(() => {
      updateTyping(false);
    }, 2000);
  };

  const toggleRecording = async () => {
    if (isRecording) {
      mediaRecorderRef.current?.stop();
      if (recordTimerRef.current) clearTimeout(recordTimerRef.current);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus") ? "audio/webm;codecs=opus" : "audio/webm";
      const mr = new MediaRecorder(stream, { mimeType });
      audioChunksRef.current = [];
      mr.ondataavailable = (e) => { if (e.data.size > 0) audioChunksRef.current.push(e.data); };
      mr.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(audioChunksRef.current, { type: mimeType });
        setPendingAudio({ blob, url: URL.createObjectURL(blob) });
        setIsRecording(false);
      };
      mr.start();
      mediaRecorderRef.current = mr;
      setIsRecording(true);
      recordTimerRef.current = setTimeout(() => mr.stop(), 30000);
    } catch {
      alert("마이크 권한이 필요해요.");
    }
  };

  const cancelAudio = () => {
    if (pendingAudio) URL.revokeObjectURL(pendingAudio.url);
    setPendingAudio(null);
  };

  const sendAudio = async () => {
    if (!pendingAudio || sendingAudio || !nickname || !currentChatUser) return;
    setSendingAudio(true);
    try {
      await new Promise<void>((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(pendingAudio.blob);
        reader.onloadend = async () => {
          try {
            await addDoc(collection(db, "messages"), {
              from: nickname,
              to: currentChatUser.nickname,
              content: reader.result as string,
              type: "audio",
              createdAt: serverTimestamp(),
              readBy: [nickname],
            });
            URL.revokeObjectURL(pendingAudio.url);
            setPendingAudio(null);
            resolve();
          } catch (e) { reject(e); }
        };
        reader.onerror = reject;
      });
    } catch {
      alert("전송 실패. 다시 시도해주세요.");
    } finally {
      setSendingAudio(false);
    }
  };

  const sendMessage = async (textOverride?: string) => {
    const rawInput = textOverride ?? input;
    if (!rawInput.trim() || !nickname || !currentChatUser || isSending)
      return;

    const text = rawInput.trim();
    const isSpoiler = spoilerMode && textOverride === undefined;

    // 초성 퀴즈 정답 체크
    if (chosungGame?.active && !chosungGame.solved && wordGameKey) {
      if (text === chosungGame.answer.trim()) {
        await setDoc(doc(db, "chosunggame_1v1", wordGameKey), {
          active: true, consonants: chosungGame.consonants, answer: chosungGame.answer,
          startedBy: chosungGame.startedBy, solved: true, solvedBy: nickname,
        });
        await addDoc(collection(db, "messages"), {
          from: nickname, to: currentChatUser.nickname,
          content: `🎉 정답! ${nickname}님이 맞췄어요! 정답은 「${chosungGame.answer}」`,
          type: "system", createdAt: serverTimestamp(),
        });
        if (textOverride === undefined) clearSentDraft(rawInput); setReplyTo(null); return;
      }
    }

    // 369 검증
    if (game369?.active && wordGameKey) {
      const expected = game369.currentNumber + 1;
      const requiredClaps = String(expected).split("").filter(d => "369".includes(d)).length;
      const isClap = requiredClaps > 0 && (text === "👏".repeat(requiredClaps) || text === "박수" || text === "짝".repeat(requiredClaps));
      if (is369(expected)) {
        if (!isClap) {
          await end369(`❌ ${expected}에서 ${"👏".repeat(requiredClaps)}를 쳐야 했는데 ${nickname}님이 틀렸어요! 게임 종료.`);
          if (textOverride === undefined) clearSentDraft(rawInput);
          return;
        }
      } else {
        if (text !== String(expected)) {
          await end369(`❌ ${expected}가 정답이었는데 ${nickname}님이 틀렸어요! 게임 종료.`);
          if (textOverride === undefined) clearSentDraft(rawInput);
          return;
        }
      }
      await setDoc(doc(db, "game369_1v1", wordGameKey), {
        active: true, currentNumber: expected, lastPlayer: nickname, startedBy: game369.startedBy,
      });
    }

    // 끝말잇기 검증
    if (wordGame?.active && wordGameKey) {
      if (wordGame.lastChar && text.charAt(0) !== wordGame.lastChar) {
        await endWordGame(`❌ '${wordGame.lastChar}'(으)로 시작해야 하는데 '${text}'를 입력했어요. ${nickname}님 탈락! 게임 종료.`);
        if (textOverride === undefined) clearSentDraft(rawInput);
        return;
      }
      const newLastChar = text.charAt(text.length - 1);
      await setDoc(doc(db, "wordgame_1v1", wordGameKey), {
        active: true, lastWord: text, lastChar: newLastChar,
        lastPlayer: nickname, startedBy: wordGame.startedBy || nickname,
      });
    }

    updateTyping(false);

    const msgData: any = {
      from: nickname,
      to: currentChatUser.nickname,
      fromUid: uid,
      toUid: currentChatUser.id,
      content: text,
      type: "text",
        ...(isSpoiler ? { spoiler: true } : {}),
        ...(selectedEffect !== "none" && textOverride === undefined ? { bubbleEffect: selectedEffect } : {}),
      createdAt: serverTimestamp(),
      readBy: [nickname],
    };

    if (replyTo) {
      msgData.replyTo = replyTo;
    }

    setIsSending(true);
    try {
      await addDoc(collection(db, "messages"), msgData);

      if (textOverride === undefined) clearSentDraft(rawInput);
      setReplyTo(null);
      setSpoilerMode(false);
      setSelectedEffect("none");
      apiFetch("/api/fcm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          toNicknames: [currentChatUser.nickname],
          fromNickname: nickname,
          message: isSpoiler ? "🔒 스포일러 메시지가 왔어요" : text.length > 60 ? text.slice(0, 60) + "…" : text,
          url: `/avatar?open=${encodeURIComponent(nickname ?? "")}`,
        }),
      }).catch(() => {});
    } catch {
      alert("메시지 전송에 실패했어요. 다시 시도해줘!");
    } finally {
      setIsSending(false);
    }
  };

  const compressToBase64 = (
    file: File
  ): Promise<string> =>
    new Promise((resolve, reject) => {
      const img = new Image();

      const url = URL.createObjectURL(file);

      img.onload = () => {
        const maxPx = 800;

        const ratio = Math.min(
          maxPx / img.width,
          maxPx / img.height,
          1
        );

        const canvas = document.createElement("canvas");

        canvas.width = img.width * ratio;
        canvas.height = img.height * ratio;

        canvas
          .getContext("2d")
          ?.drawImage(img, 0, 0, canvas.width, canvas.height);

        URL.revokeObjectURL(url);

        resolve(canvas.toDataURL("image/jpeg", 0.75));
      };

      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error("이미지 로드 실패"));
      };

      img.src = url;
    });

  const sendImage = async (file: File, drawingStrokes?: DrawingStroke[]) => {
    if (!nickname || !currentChatUser) return;
    const base64 = await compressToBase64(file);
    await addDoc(collection(db, "messages"), {
      from: nickname,
      to: currentChatUser.nickname,
      content: base64,
      type: "image",
      ...(validDrawing(drawingStrokes) ? { drawingStrokes } : {}),
      createdAt: serverTimestamp(),
      readBy: [nickname],
    });
    apiFetch("/api/fcm", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        toNicknames: [currentChatUser.nickname],
        fromNickname: nickname,
        message: "📷 사진을 보냈어요",
        url: `/avatar?open=${encodeURIComponent(nickname ?? "")}`,
      }),
    }).catch(() => {});
  };

  const sendSticker = async (sticker: CustomSticker) => {
    if (!nickname || !currentChatUser) throw Error("채팅방을 다시 열어 줘.");
    const image = sticker.image;
    await addDoc(collection(db, "messages"), {
      from: nickname,
      to: currentChatUser.nickname,
      content: image,
      type: "sticker",
      stickerMotion: sticker.motion,
      stickerName: sticker.name,
      ...(sticker.voice ? { stickerVoice: sticker.voice } : {}),
      ...(sticker.face ? { stickerFace: sticker.face } : {}),
      createdAt: serverTimestamp(),
      readBy: [nickname],
    });
    apiFetch("/api/fcm", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        toNicknames: [currentChatUser.nickname],
        fromNickname: nickname,
        message: "✨ 움직이는 이모티콘을 보냈어요",
        url: `/avatar?open=${encodeURIComponent(nickname ?? "")}`,
      }),
    }).catch(() => {});
    setShowStickerStudio(false);
  };

  const sendDrawing = async (dataUrl: string, strokes?: DrawingStroke[]) => {
    if (!nickname || !currentChatUser) return;
    const res = await fetch(dataUrl);
    const blob = await res.blob();
    const file = new File([blob], "drawing.png", { type: "image/png" });
    await sendImage(file, strokes);
    setShowDrawCanvas(false);
  };

  const cancelPendingImage = () => {
    pendingImages.forEach(p => URL.revokeObjectURL(p.previewUrl));
    setPendingImages([]);
  };
  const removePendingImage = (index: number) => {
    URL.revokeObjectURL(pendingImages[index].previewUrl);
    setPendingImages(previous => previous.filter((_, i) => i !== index));
  };
  const sendPendingImage = async () => {
    if (!pendingImages.length || photoSendLock.current || !nickname || !currentChatUser) return;
    photoSendLock.current = true; setSendingImage(true);
    try {
      const images = await preparePhotoAlbum(pendingImages.map(p => p.file));
      await addDoc(collection(db, "messages"), { from: nickname, to: currentChatUser.nickname, fromUid: uid, toUid: currentChatUser.id, content: images[0], type: "image", ...(images.length > 1 ? { images } : {}), createdAt: serverTimestamp(), readBy: [nickname] });
      cancelPendingImage();
      void apiFetch("/api/fcm", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ toNicknames: [currentChatUser.nickname], fromNickname: nickname, message: images.length > 1 ? `📷 사진 ${images.length}장을 보냈어요` : "📷 사진을 보냈어요",  url: `/avatar?open=${encodeURIComponent(nickname)}` }) }).catch(() => {});
    } catch (e) { alert(e instanceof Error ? e.message : "사진을 보내지 못했어. 다시 시도해 줘."); }
    finally { photoSendLock.current = false; setSendingImage(false); }
  };

  const acceptFriendRequest = async (req: any) => {
    if (!uid) return;
    const chatId = [uid, req.from].sort().join("_");
    await setDoc(doc(db, "friends", chatId), {
      users: [uid, req.from],
      createdAt: Date.now(),
    });
    await deleteDoc(doc(db, "friend_requests", req.id));
  };

  const rejectFriendRequest = async (req: any) => {
    await deleteDoc(doc(db, "friend_requests", req.id));
  };

  const deletion = useChatDeleteSelection(uid && currentChatUser ? JSON.stringify([uid, currentChatUser.nickname]) : undefined, ["messages"], messages, nickname);
  const startDeleteSelection = () => {
    setCtxMenu(null);
    deletion.begin();
  };

  const editMessage = (id: string) => {
    const msg = messages.find((m) => m.id === id);
    if (!msg || msg.type === "sticker" || msg.type === "appointment") return;
    setEditingMsgId(id);
    setEditingText(msg.content);
    setCtxMenu(null);
  };

  const saveEdit = async () => {
    if (!editingMsgId || !editingText.trim()) return;
    await updateDoc(doc(db, "messages", editingMsgId), {
      content: editingText.trim(),
      edited: true,
    });
    setEditingMsgId(null);
    setEditingText("");
  };

  const toggleReaction = async (
    msgId: string,
    emoji: string
  ) => {
    if (!nickname) return;

    const msg = messages.find((m) => m.id === msgId);

    if (!msg) return;

    const reactions = { ...(msg.reactions || {}) };

    const users = reactions[emoji] || [];

    if (users.includes(nickname)) {
    const newUsers = users.filter((u) => u !== nickname);

      if (newUsers.length === 0) {
        delete reactions[emoji];
      } else {
        reactions[emoji] = newUsers;
      }
    } else {
      reactions[emoji] = [...users, nickname];
    }

    await updateDoc(doc(db, "messages", msgId), {
      reactions,
    });

    setCtxMenu(null);
  };

  const blockUser = async (
    targetNickname: string,
    targetId: string
  ) => {
    const exist = blocked.find(
      (b) => b.target_id === targetId
    );

    if (exist) {
      await deleteDoc(doc(db, "blocked", exist.id));
      return;
    }

    await addDoc(collection(db, "blocked"), {
      user_id: nickname,
      target_id: targetId,
      target_name: targetNickname,
      createdAt: serverTimestamp(),
    });
  };

  const isBlocked = (id: string) =>
    blocked.some((b) => b.target_id === id);

  const toggleHide = async (targetUid: string, targetNickname: string) => {
    try {
      await hidden.hide(targetUid, targetNickname);
    } catch { alert("친구를 숨기지 못했어. 잠시 후 다시 시도해 줘."); }
  };

  const toggleMute = async (targetUid: string, targetNickname: string) => {
    if (!uid) return;
    if (mutedDocs[targetUid]) {
      await deleteDoc(doc(db, "muted", mutedDocs[targetUid]));
    } else {
      await addDoc(collection(db, "muted"), { user_id: uid, target_uid: targetUid, target_name: targetNickname });
    }
  };

  const toggleFavorite = async (targetUid: string, targetNickname: string) => {
    if (!uid) return;
    if (favoriteDocs[targetUid]) {
      await deleteDoc(doc(db, "favorites", favoriteDocs[targetUid]));
    } else {
      await addDoc(collection(db, "favorites"), { user_id: uid, target_uid: targetUid, target_name: targetNickname });
    }
  };

  const openCtxMenu = (
    e: React.MouseEvent | React.TouchEvent,
    m: Message,
    isMine: boolean
  ) => {
    e.stopPropagation();
    let x = 0;
    let y = 0;

    if ("touches" in e) {
      x = e.touches[0].clientX;
      y = e.touches[0].clientY;
    } else {
      e.preventDefault();
      x = e.clientX;
      y = e.clientY;
    }

    const menuW = 176;
    const menuH = isMine ? 204 : 108;
    if (x + menuW > window.innerWidth) x = window.innerWidth - menuW - 8;
    if (x < 8) x = 8;
    if (y + menuH > window.innerHeight) y = window.innerHeight - menuH - 8;
    if (y < 8) y = 8;

    setCtxMenu({ msgId: m.id, x, y, isMine, msg: m });
  };

  const chatScroll = useChatScroll(currentChatUser?.id, messages, nickname, showMsgSearch);

  const searchTerm = msgSearch.trim().normalize("NFKC").toLocaleLowerCase();
  const displayedMessages = searchTerm && !deletion.active
    ? deletion.visibleMessages.filter(m => !m.spoiler && m.type !== "image" && m.type !== "audio" && m.type !== "sticker" && m.content.normalize("NFKC").toLocaleLowerCase().includes(searchTerm))
    : deletion.visibleMessages;

  if (!nickname) {
    return (
      <PageContainer>
        <LoadingScreen />
      </PageContainer>
    );
  }

  const HL_CLS: Record<string, string> = {
    y: "bg-yellow-300/80", g: "bg-green-300/80",
    p: "bg-pink-300/80",   b: "bg-sky-300/80",
  };

  const renderHighlighted = (text: string) => {
    const parts = text.split(/(==[ygpb]:.*?==|==.*?==)/);
    return parts.map((part, i) => {
      if (!part.startsWith("==") || !part.endsWith("==") || part.length <= 4)
        return <span key={i}>{part}</span>;
      const inner = part.slice(2, -2);
      const m = inner.match(/^([ygpb]):(.+)$/);
      const cls = m ? (HL_CLS[m[1]] ?? HL_CLS.y) : HL_CLS.y;
      const content = m ? m[2] : inner;
      return <mark key={i} className={`${cls} text-slate-800 rounded px-0.5 not-italic`}>{content}</mark>;
    });
  };

  const applyHighlight = (colorKey: string) => {
    const { start, end } = hlSel;
    if (start === end) return;
    const before = input.slice(0, start);
    const selected = input.slice(start, end);
    const after = input.slice(end);
    setInput(`${before}==${colorKey}:${selected}==${after}`);
    setHlSel({ start: 0, end: 0 });
    msgInputRef.current?.focus();
  };

  const renderMsgContent = (m: Message) => {
    if (editingMsgId === m.id) {
      return (
        <div className="flex flex-col gap-2 w-[180px] max-w-full">
          <textarea
            autoFocus
            value={editingText}
            onChange={(e) => setEditingText(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); saveEdit(); } if (e.key === "Escape") { setEditingMsgId(null); } }}
            className="w-full rounded-xl bg-white/70 text-slate-700 placeholder:text-slate-400 text-sm px-3 py-2 outline-none resize-none"
            rows={2}
          />
          <div className="flex gap-2 justify-end">
            <button onClick={() => setEditingMsgId(null)} className="text-xs text-slate-500 px-3 py-1 rounded-full bg-white/60 active:scale-95 transition">취소</button>
            <button onClick={saveEdit} className="text-xs text-slate-700 font-semibold px-3 py-1 rounded-full bg-white/80 active:scale-95 transition">완료</button>
          </div>
        </div>
      );
    }
    if (m.type === "image" && m.images && m.images.length > 1) return <PhotoAlbum images={m.images} onOpen={setLightboxSrc} />;
    if (m.type === "appointment" && m.appointmentId) return <AppointmentCard id={m.appointmentId} />;
    if (m.type === "bundle") return <ForwardBundle items={m.bundle} />;
    if (m.spoiler) return <SpoilerMessage content={m.content}>{renderHighlighted(m.content)}</SpoilerMessage>;
    if (m.type === "image" && validDrawing(m.drawingStrokes)) return <DrawingReplay src={m.content} strokes={m.drawingStrokes} onExpand={() => setLightboxSrc(m.content)} />;
    if (m.type === "sticker") {
      return <AnimatedSticker src={m.content} motion={m.stickerMotion} name={m.stickerName} voice={m.stickerVoice} face={m.stickerFace} />;
    }
    if (m.type === "image") {
      return (
        <img
          src={m.content}
          alt="이미지"
          className="max-w-[min(220px,100%)] max-h-[220px] rounded-2xl object-cover cursor-pointer"
          onClick={(e) => { e.stopPropagation(); setLightboxSrc(m.content); }}
        />
      );
    }
    if (m.type === "audio") {
      return <audio src={m.content} controls className="w-[220px] max-w-full rounded-xl" />;
    }
    return (
      <span className="break-words whitespace-pre-wrap">
        {renderHighlighted(m.content)}
      </span>
    );
  };

  const renderSystemMsg = (m: Message) => (
    <div key={m.id} className="flex justify-center my-1">
      <div className="bg-sky-50 border border-sky-100 text-sky-600 text-xs font-bold px-4 py-2 rounded-full">
        {m.content}
      </div>
    </div>
  );

  const theme = THEMES.find(t => t.id === activeTheme) || THEMES[0];
  const accent = ACCENT[activeTheme] || ACCENT.sky;

  const renderChat = () => (
    <div className="flex-1 flex flex-col overflow-hidden">
      {currentChatUser && (
        <div className="flex items-center justify-between shrink-0 px-4 py-3 bg-white/70 backdrop-blur-xl border-b border-white/80" style={{ boxShadow: "0 1px 12px rgba(0,0,0,0.06)", paddingTop: "calc(0.75rem + env(safe-area-inset-top))" }}>
          <div className="flex min-w-0 items-center gap-2 mr-2">
            <button
              onClick={() => { setCurrentChatUser(null); setShowHeaderMenu(false); setShowPlusMenu(false); setShowThemePicker(false); setCtxMenu(null); router.replace("/avatar"); }}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-gray-500 transition hover:bg-white/70 active:scale-90"
            >
              <BackIcon aria-hidden="true" size={20} strokeWidth={1.8} className="inline-block shrink-0 align-middle" />
            </button>

            <div className="relative shrink-0">
              {currentChatUser.profileImage ? (
                <img
                  src={currentChatUser.profileImage}
                  alt={currentChatUser.nickname}
                  className="w-11 h-11 rounded-full object-cover shadow"
                />
              ) : (
                <div className="w-11 h-11 rounded-full bg- text-white font-bold flex items-center justify-center shadow">
                  {currentChatUser.nickname[0]}
                </div>
              )}
            </div>

            <div className="min-w-0">
              <div className="truncate font-bold text-gray-800">
                {currentChatUser.nickname}
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button type="button" aria-label="채팅방 배경" title="채팅방 배경" aria-expanded={showThemePicker}
              onClick={(event) => { event.stopPropagation(); setShowThemePicker(open => !open); }}
              className="grid size-9 shrink-0 place-items-center rounded-full text-slate-600 transition hover:bg-white active:scale-90">
              <Palette size={20} color={accent.to} aria-hidden="true" />
            </button>
            <PhoneCallButton key={currentChatUser.id} userId={currentChatUser.id} nickname={currentChatUser.nickname} color={accent.from} cachedPhone={currentChatUser.phone} />
            <button type="button" aria-label="메시지 검색" title="메시지 검색" aria-expanded={showMsgSearch} aria-controls="chat-message-search"
              onClick={() => { setShowMsgSearch(p => !p); setMsgSearch(""); }}
              className="-ml-1 w-9 h-9 shrink-0 flex items-center justify-center rounded-xl bg-white/70 hover:bg-white active:scale-95 transition" style={{ color: accent.from }}>
              <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 5 5" /></svg>
            </button>

            <button
              onClick={(e) => { e.stopPropagation(); setShowHeaderMenu((p) => !p); }}
              className="w-9 h-9 flex items-center justify-center rounded-xl bg-gray-100 hover:bg-gray-200 transition text-gray-500"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>
            </button>
          </div>
        </div>
      )}

      {showHeaderMenu && currentChatUser && (
        <div className="fixed top-[56px] right-3 z-[9999] bg-white rounded-2xl shadow-xl border border-gray-100 overflow-hidden w-36"
          onClick={(e) => e.stopPropagation()}>
          <button
            onClick={async () => {
              setShowHeaderMenu(false);
              if (!nickname || !currentChatUser) return;
              if (!confirm(`${currentChatUser.nickname}님과의 대화를 모두 삭제하고 나가시겠습니까?`)) return;
              const { getDocs: _getDocs, query: _query, collection: _col, where: _where, deleteDoc: _del, doc: _doc } = await import("firebase/firestore");
              const snap = await _getDocs(_query(_col(db, "messages"),
                _where("from", "in", [nickname, currentChatUser.nickname]),
              ));
              await Promise.all(
                snap.docs
                  .filter(d => {
                    const data = d.data();
                    return (
                      (data.from === nickname && data.to === currentChatUser.nickname) ||
                      (data.from === currentChatUser.nickname && data.to === nickname)
                    );
                  })
                  .map(d => _del(_doc(db, "messages", d.id)))
              );
              setCurrentChatUser(null);
            }}
            className="w-full px-4 py-3 text-left text-sm text-red-500 hover:bg-red-50 transition"
          >
            나가기
          </button>
        </div>
      )}

      {showThemePicker && (
        <div className="fixed top-[56px] right-4 bg-white/90 backdrop-blur-2xl rounded-2xl shadow-2xl border border-white/80 p-2.5 flex gap-2 z-[9999]"
          style={{ boxShadow: "0 8px 40px rgba(0,0,0,0.12)" }}
          onClick={(e) => e.stopPropagation()}>
          {THEMES.map(t => {
            const a = ACCENT[t.id];
            return (
              <button key={t.id} title={t.id} onClick={() => { setActiveTheme(t.id); if (currentChatUser?.id) localStorage.setItem(`chatTheme_1on1_${currentChatUser.id}`, t.id); setShowThemePicker(false); }}
                className={`w-7 h-7 rounded-full border-2 transition-all hover:scale-110 ${activeTheme === t.id ? "scale-110" : "border-white/40"}`}
                style={{ background: `linear-gradient(135deg, ${a.from}, ${a.to})`, borderColor: activeTheme === t.id ? a.from : undefined, boxShadow: activeTheme === t.id ? `0 0 0 2px ${a.ring}` : undefined }}/>
            );
          })}
        </div>
      )}

      {pushBlocked && (
        <div className="m-3 px-4 py-3 rounded-2xl bg-red-50 text-sm text-red-600">
          브라우저 알림이 차단되어 있어요
        </div>
      )}

      {wordGame?.active && (
        <div className="flex items-center justify-between px-4 py-2 bg-sky-50 border-b border-sky-100 shrink-0">
          <div className="flex items-center gap-2">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-sky-700">
              <rect x="2" y="6" width="20" height="14" rx="6"/><line x1="6" y1="13" x2="10" y2="13"/><line x1="8" y1="11" x2="8" y2="15"/><circle cx="16" cy="12" r="1" fill="currentColor"/><circle cx="18" cy="14" r="1" fill="currentColor"/>
            </svg>
            <span className="text-xs font-black text-sky-700">끝말잇기 진행 중</span>
            {wordGame.lastChar && (
              <span className="px-2.5 py-0.5 rounded-full bg-sky-200 text-sky-700 text-xs font-black">
                다음: &apos;{wordGame.lastChar}&apos;
              </span>
            )}
          </div>
          <button onClick={() => endWordGame("🏳️ 끝말잇기가 종료됐어요.")} className="text-[10px] text-slate-400 font-bold px-2">종료</button>
        </div>
      )}

      {chosungGame?.active && !chosungGame.solved && (
        <div className="flex items-center justify-between px-4 py-2 bg-purple-50 border-b border-purple-100 shrink-0">
          <div className="flex items-center gap-2">
            <span className="text-xs font-black text-purple-700"><UiCircleHelp aria-hidden="true" className="inline-block h-[1em] w-[1em] shrink-0 align-[-0.12em]" /> 초성 퀴즈</span>
            <span className="px-2.5 py-0.5 rounded-full bg-purple-200 text-purple-700 text-xs font-black tracking-widest">【 {chosungGame.consonants} 】</span>
          </div>
          <button onClick={() => endChosungGame(`❌ 초성 퀴즈 종료. 정답은 「${chosungGame.answer}」였어요.`)} className="text-[10px] text-slate-400 font-bold px-2">종료</button>
        </div>
      )}

      {game369?.active && (
        <div className="flex items-center justify-between px-4 py-2 bg-orange-50 border-b border-orange-100 shrink-0">
          <div className="flex items-center gap-2">
            <span className="text-xs font-black text-orange-700"><UiListOrdered aria-hidden="true" className="inline-block h-[1em] w-[1em] shrink-0 align-[-0.12em]" /> 369 게임</span>
            <span className="px-2.5 py-0.5 rounded-full bg-orange-200 text-orange-700 text-xs font-black">
              다음: {game369.currentNumber + 1}{is369(game369.currentNumber + 1) ? <>{" → "}<UiHand aria-hidden="true" className="inline-block h-[1em] w-[1em] shrink-0 align-[-0.12em]" /></> : ""}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={sendClap}
              className="px-3 py-1 rounded-xl bg-orange-400 text-white text-sm font-black active:scale-90 transition">
              <UiHand aria-hidden="true" className="inline-block h-[1em] w-[1em] shrink-0 align-[-0.12em]" /> 박수
            </button>
            <button onClick={() => end369("🏳️ 369 게임이 종료됐어요.")} className="text-[10px] text-slate-400 font-bold px-2">종료</button>
          </div>
        </div>
      )}




      {showMsgSearch && (
        <div id="chat-message-search" role="search" aria-label="현재 채팅방 메시지 검색" className="shrink-0 px-4 py-2 bg-white/80 border-b border-white/80">
          <div className="flex items-center gap-2">
            <input autoFocus type="search" aria-label="메시지 검색어" placeholder="메시지 검색…" value={msgSearch}
              onChange={e => setMsgSearch(e.target.value)}
              onKeyDown={e => { if (e.key === "Escape") { setShowMsgSearch(false); setMsgSearch(""); } }}
              className="min-w-0 flex-1 rounded-full border border-gray-200 bg-white px-4 py-2 text-sm outline-none focus:border-sky-300" />
            <button type="button" aria-label="검색 닫기" title="검색 닫기" onClick={() => { setShowMsgSearch(false); setMsgSearch(""); }} className="w-9 h-9 flex items-center justify-center rounded-full text-gray-400 hover:bg-gray-100">
              <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="m6 6 12 12M18 6 6 18" /></svg>
            </button>
          </div>
          {searchTerm && <p role="status" className="mt-1 px-2 text-xs text-gray-400">{displayedMessages.length}개 메시지</p>}
        </div>
      )}

      <div className="relative flex-1 min-h-0 flex flex-col">
      <div
        ref={chatScroll.viewportRef} onScroll={chatScroll.onScroll}
        className="flex-1 min-h-0 min-w-0 overflow-x-hidden overflow-y-auto px-4 py-5 flex flex-col gap-3 relative" style={chatCharacterBackground(activeTheme, theme.bg)}
        onClick={() => { setCtxMenu(null); setShowThemePicker(false); }}
      >
        <div ref={chatScroll.contentRef} className="relative flex flex-col gap-3">
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          <div className="absolute -top-8 -left-8 w-48 h-48 rounded-full blur-3xl opacity-50" style={{ background: theme.blob1 }}/>
          <div className="absolute top-1/3 -right-10 w-40 h-40 rounded-full blur-3xl opacity-40" style={{ background: theme.blob2 }}/>
          <div className="absolute -bottom-6 left-1/3 w-36 h-36 rounded-full blur-3xl opacity-40" style={{ background: theme.blob3 }}/>
        </div>
        {searchTerm && displayedMessages.length === 0 && <p role="status" className="relative text-center text-sm text-gray-500 py-8">검색한 메시지가 없어.</p>}
        {displayedMessages.map((m, i) => {
          if (m.type === "system") return <div key={m.id} className={`relative ${deletion.active ? "pl-10" : ""}`}><MessageDeleteCheckbox message={m} selection={deletion} />{renderSystemMsg(m)}</div>;

          const isMine = m.from === nickname;
          const emojiOnly = !m.spoiler && (m.type === "text" || !m.type) && isEmojiOnly(m.content);
          const bareMessage = editingMsgId !== m.id && (m.type === "image" || m.type === "sticker" || m.type === "appointment" || emojiOnly);
          const currentDate = formatDateLabel(m.createdAt);
          const prevDate = i > 0 ? formatDateLabel(displayedMessages[i - 1].createdAt) : null;
          const showDate = currentDate && currentDate !== prevDate;

          return (
            <div key={m.id}>
              {showDate && (
                <div className="flex items-center gap-2 my-2">
                  <div className="flex-1 h-px bg-gray-200" />
                  <span className="text-xs text-gray-400 shrink-0">{currentDate}</span>
                  <div className="flex-1 h-px bg-gray-200" />
                </div>
              )}
            <div
              key={m.id}
              className={`relative flex ${deletion.active ? "pl-10" : ""} items-end gap-2 ${
                isMine
                  ? "justify-end"
                  : "justify-start"
              }`}
            >
                <MessageDeleteCheckbox message={m} selection={deletion} />
              {!isMine && (
                <div className="shrink-0 self-end mb-1">
                  {currentChatUser?.profileImage ? (
                    <img
                      src={currentChatUser.profileImage}
                      alt={currentChatUser.nickname}
                      className="w-8 h-8 rounded-full object-cover shadow"
                    />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-yellow-200 flex items-center justify-center text-xs font-bold text-white shadow">
                      {m.from[0]}
                    </div>
                  )}
                </div>
              )}
              <div className="min-w-0 max-w-[75%] [overflow-wrap:anywhere]">
                {!isMine && (
                  <div className="flex items-center gap-1.5 mb-1 ml-1">
                    <span className="text-xs text-gray-400"><CosmeticName nickname={m.from} /></span>
                  </div>
                )}

                {m.replyTo && (
                  <div className="mb-1 px-3 py-2 rounded-xl bg-sky-50 text-xs">
                    <div className="font-semibold text-sky-700">
                      {m.replyTo.from}
                    </div>

                    <div className="truncate text-gray-500">
                      {m.replyTo.spoiler ? <><UiLock aria-hidden="true" className="inline-block h-[1em] w-[1em] shrink-0 align-[-0.12em]" />{" 스포일러 메시지"}</> : m.replyTo.type === "image"
                        ? <><UiCamera aria-hidden="true" className="inline-block h-[1em] w-[1em] shrink-0 align-[-0.12em]" />{" 사진"}</>
                        : m.replyTo.content?.startsWith("data:image/") ? <><UiSparkles aria-hidden="true" className="inline-block h-[1em] w-[1em] shrink-0 align-[-0.12em]" />{" 이모티콘"}</> : m.replyTo.content}
                    </div>
                  </div>
                )}

                <BubbleEntrance effect={m.bubbleEffect} isMine={isMine} messageId={m.id} nickname={m.from} bare={bareMessage}><div
                  className={`${bareMessage ? "p-0 text-gray-800" : "px-4 py-2.5 text-sm leading-relaxed font-medium"} ${bareMessage ? "" :
                    isMine
                      ? "text-slate-800 rounded-[1.4rem] rounded-br-md"
                      : "bg-white backdrop-blur-sm text-gray-800 rounded-[1.4rem] rounded-bl-md shadow-sm"
                  }`}
                  style={!bareMessage && isMine ? { background: `${accent.ring}88` } : {}}
                  onContextMenu={(e) =>
                    openCtxMenu(e, m, isMine)
                  }
                  onClick={(e) => {
                    if (editingMsgId === m.id || (e.target as HTMLElement).closest("button, textarea, input, audio, a")) return;
                    openCtxMenu(e, m, isMine);
                  }}
                >
                  {emojiOnly && editingMsgId !== m.id ? <span className="block text-[48px] leading-snug break-words whitespace-pre-wrap">{m.content}</span> : renderMsgContent(m)}
                </div></BubbleEntrance>

                {m.reactions &&
                  Object.keys(m.reactions).length >
                    0 && (
                    <div className="flex gap-1 flex-wrap mt-1">
                      {Object.entries(
                        m.reactions
                      ).map(([emoji, users]) => (
                        <button
                          key={emoji}
                          onClick={() =>
                            toggleReaction(
                              m.id,
                              emoji
                            )
                          }
                          className={`text-xs px-2 py-1 rounded-full border ${
                            users.includes(
                              nickname
                            )
                              ? "bg-sky-200 border-blue-300 text-blue-700"
                              : "bg-white border-gray-200"
                          }`}
                        >
                          {emoji} {users.length}
                        </button>
                      ))}
                    </div>
                  )}

                {m.type !== "image" && m.type !== "audio" && (() => {
                  const url = extractFirstUrl(m.content);
                  return url ? <LinkPreview url={url} isMine={isMine} /> : null;
                })()}

                <div
                  className={`mt-1 text-[10px] text-gray-400 flex items-center gap-1 ${
                    isMine ? "justify-end" : "justify-start"
                  }`}
                >
                  {(() => {
                    const readByArr = m.readBy || [];
                    const unread = 2 - readByArr.length;
                    return unread > 0 ? (
                      <span className="text-sky-600 font-bold">{unread}</span>
                    ) : null;
                  })()}
                  {m.edited && <span>수정됨</span>}
                  <span>{formatTime(m.createdAt)}</span>
                </div>
              </div>
            </div>
            </div>
          );
        })}

        {/* 타이핑 인디케이터 */}
        {peerTyping && (
          <div className="flex items-end gap-2 animate-[fadeIn_0.2s_ease]">
            <div className="w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold shrink-0" style={{ background: `${accent.ring}55`, color: accent.from }}>
              {currentChatUser?.nickname?.[0] ?? "?"}
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="text-[10px] text-slate-400 px-1">{currentChatUser?.nickname}</span>
              <div className="bg-white rounded-[18px] rounded-bl-sm px-4 py-3 shadow-sm flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full motion-safe:animate-bounce" style={{ background: accent.from, animationDelay: "0ms" }} />
                <span className="w-1.5 h-1.5 rounded-full motion-safe:animate-bounce" style={{ background: accent.from, animationDelay: "150ms" }} />
                <span className="w-1.5 h-1.5 rounded-full motion-safe:animate-bounce" style={{ background: accent.from, animationDelay: "300ms" }} />
              </div>
            </div>
          </div>
        )}

        {isSending && (
          <div className="flex justify-end">
            <div className="rounded-2xl rounded-tr-sm px-4 py-3 shadow-sm" style={{ background: `${accent.ring}88` }}>
              <span className="flex gap-1 items-center py-0.5">
                <span className="w-1.5 h-1.5 rounded-full motion-safe:animate-bounce" style={{ background: accent.from, animationDelay: "0ms" }}/>
                <span className="w-1.5 h-1.5 rounded-full motion-safe:animate-bounce" style={{ background: accent.from, animationDelay: "150ms" }}/>
                <span className="w-1.5 h-1.5 rounded-full motion-safe:animate-bounce" style={{ background: accent.from, animationDelay: "300ms" }}/>
              </span>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
        </div>
      </div>
      <MessageDeleteToolbar selection={deletion} />
      {chatScroll.away && !showMsgSearch && <ChatScrollButton count={chatScroll.newCount} onClick={chatScroll.goToLatest} color={accent.from} />}
      </div>

      {replyTo && (
        <div className="px-4 py-2 bg-sky-50 border-t flex items-center gap-3">
          <div className="w-1 h-10 rounded-full bg-blue-400" />

          <div className="flex-1 min-w-0">
            <div className="text-xs font-semibold text-sky-700">
              {replyTo.from}
            </div>

            <div className="text-xs text-gray-500 truncate">
              {replyTo.spoiler ? <><UiLock aria-hidden="true" className="inline-block h-[1em] w-[1em] shrink-0 align-[-0.12em]" />{" 스포일러 메시지"}</> : replyTo.type === "image"
                ? <><UiCamera aria-hidden="true" className="inline-block h-[1em] w-[1em] shrink-0 align-[-0.12em]" />{" 사진"}</>
                : replyTo.content?.startsWith("data:image/") ? <><UiSparkles aria-hidden="true" className="inline-block h-[1em] w-[1em] shrink-0 align-[-0.12em]" />{" 이모티콘"}</> : replyTo.content}
            </div>
          </div>

          <button
            onClick={() => setReplyTo(null)}
            className="text-gray-400"
          >
            ✕
          </button>
        </div>
      )}

      {pendingImages.length > 0 && <PendingPhotos photos={pendingImages} sending={sendingImage} onRemove={removePendingImage} onCancel={cancelPendingImage} onSend={sendPendingImage} />}

      {pendingAudio && (
        <div className="px-3 py-2 bg-white flex items-center gap-2 shrink-0">
          <span className="text-lg shrink-0"><UiMusic2 aria-hidden="true" className="inline-block h-[1em] w-[1em] shrink-0 align-[-0.12em]" /></span>
          <span className="text-xs font-black text-sky-600 shrink-0">대기중</span>
          <audio src={pendingAudio.url} controls className="flex-1 h-8 min-w-0" />
          <button onClick={cancelAudio} disabled={sendingAudio} className="w-8 h-8 rounded-full bg-white flex items-center justify-center text-gray-400 text-xs font-bold shrink-0 disabled:opacity-40">✕</button>
          <button onClick={sendAudio} disabled={sendingAudio} className="w-10 h-10 rounded-[12px] bg-sky-200 text-white flex items-center justify-center shrink-0 disabled:opacity-50">
            {sendingAudio ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : "➤"}
          </button>
        </div>
      )}

      {spoilerMode && <SpoilerComposerNotice onCancel={() => setSpoilerMode(false)} />}
      {showEffectPicker && <BubbleEffectPicker value={selectedEffect} onChange={value => { setSelectedEffect(value); setShowEffectPicker(false); }} onClose={() => setShowEffectPicker(false)} color={accent.from} softColor={accent.ring} />}
      {selectedEffect !== "none" && <div className="mx-4 mb-1 flex items-center justify-between rounded-xl px-3 py-2 text-xs" style={{ background: `${accent.ring}55`, color: accent.from }}>
        <span>다음 메시지 · {BUBBLE_EFFECTS.find(effect => effect.id === selectedEffect)?.label}</span>
        <button type="button" aria-label="등장 효과 취소" onClick={() => setSelectedEffect("none")} className="px-2 py-1">✕</button>
      </div>}
      <div className="shrink-0 px-3 pb-5 pt-2.5">
        <input
          type="file"
          ref={imageInputRef}
          accept="image/*"
          multiple
          disabled={sendingImage}
          className="hidden"
          onChange={(e) => {
            const files = Array.from(e.target.files || []);
            e.target.value = "";
            if (!files.length) return;
            if (pendingImages.length + files.length > 9) { alert("사진은 합쳐서 9장까지 선택해 줘. 기존에 고른 사진은 그대로 있어."); return; }
            const added = files.map(file => ({ file, previewUrl: URL.createObjectURL(file) }));
            setPendingImages(previous => [...previous, ...added]);
          }}
        />

        <div className={`flex items-center gap-2 rounded-full px-4 py-3 transition-shadow relative overflow-visible sm:px-5 ${chatJelly.composer}`}>
        {/* + 버튼 (이미지/Aa/마이크 묶음) */}
        <div className="relative shrink-0">
          {showPlusMenu && (
            <div className={`${plusMenuStyles.menu} absolute bottom-[52px] left-0 z-50 animate-[fadeInUp_0.15s_ease]`}>
              <AppointmentLauncher context={{ kind: "dm", peerUid: currentChatUser.id }} onOpen={() => setShowPlusMenu(false)} />
              <button onMouseDown={(e) => e.preventDefault()} onClick={() => { setShowEffectPicker(true); setShowPlusMenu(false); }}
                className="flex flex-col items-center gap-1 w-14 py-2 rounded-[14px] bg-white border border-sky-200 text-sky-600 active:scale-95 transition">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5L12 3Z"/><path d="M20 2v4m-2-2h4"/></svg>
                <span className="text-[9px] font-bold">등장 효과</span>
              </button>
              <button onMouseDown={(e) => e.preventDefault()} onClick={() => { setSpoilerMode(true); setShowPlusMenu(false); }}
                className="flex flex-col items-center gap-1 w-14 py-2 rounded-[14px] bg-white border border-sky-200 text-sky-600 active:scale-95 transition">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>
                <span className="text-[9px] font-bold">스포일러</span>
              </button>
              <button
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => { imageInputRef.current?.click(); setShowPlusMenu(false); }}
                className="flex flex-col items-center gap-1 w-14 py-2 rounded-[14px] bg-white border border-sky-200 shadow-md text-sky-600 active:scale-95 transition"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/>
                </svg>
                <span className="text-[9px] font-bold text-sky-500">이미지</span>
              </button>
              <div className="relative">
                <button
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    if (hlSel.start !== hlSel.end) { applyHighlight(hlColor); setShowPlusMenu(false); }
                    else setShowHlPicker((p) => !p);
                  }}
                  className="flex flex-col items-center gap-1 w-14 py-2 rounded-[14px] bg-white border border-sky-200 shadow-md active:scale-95 transition"
                >
                  <span className="text-[13px] font-black text-sky-500">Aa</span>
                  <span className="text-[9px] font-bold text-sky-500">글자 강조</span>
                </button>
                {showHlPicker && (
                  <div className="absolute bottom-14 left-0 bg-white rounded-2xl shadow-xl p-2 flex gap-2 z-50">
                    {(["y","g","p","b"] as const).map((key) => (
                      <button
                        key={key}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => { setHlColor(key); setShowHlPicker(false); }}
                        className={`w-8 h-8 rounded-full ${{ y:"bg-yellow-300", g:"bg-green-300", p:"bg-pink-300", b:"bg-sky-300" }[key]} active:scale-90 transition ${key === hlColor ? "ring-2 ring-offset-1 ring-slate-400" : ""}`}
                      />
                    ))}
                  </div>
                )}
              </div>
              <button
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => { toggleRecording(); setShowPlusMenu(false); }}
                className={`flex flex-col items-center gap-1 w-14 py-2 rounded-[14px] border shadow-md active:scale-95 transition ${isRecording ? "bg-red-50 border-red-200 text-red-500 animate-pulse" : "bg-white border-sky-200 text-sky-600"}`}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/>
                  <path d="M19 10v2a7 7 0 0 1-14 0v-2"/>
                  <line x1="12" y1="19" x2="12" y2="23"/>
                  <line x1="8" y1="23" x2="16" y2="23"/>
                </svg>
                <span className="text-[9px] font-bold">마이크</span>
              </button>
              <button
                onMouseDown={(e) => e.preventDefault()}
                onClick={startDictation}
                className={`flex flex-col items-center gap-1 w-14 py-2 rounded-[14px] border shadow-md active:scale-95 transition ${isDictating ? "bg-green-50 border-green-300 text-green-600 animate-pulse" : "bg-white border-sky-200 text-sky-600"}`}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                  <line x1="4" y1="9" x2="4" y2="15"/><line x1="8" y1="6" x2="8" y2="18"/><line x1="12" y1="3" x2="12" y2="21"/><line x1="16" y1="6" x2="16" y2="18"/><line x1="20" y1="9" x2="20" y2="15"/>
                </svg>
                <span className="text-[9px] font-bold">{isDictating ? "듣는중" : "받아쓰기"}</span>
              </button>
              <button onMouseDown={(e) => e.preventDefault()} onClick={() => { setShowStickerStudio(true); setShowPlusMenu(false); }}
                className="flex flex-col items-center gap-1 w-14 py-2 rounded-[14px] bg-white border border-sky-200 shadow-md text-sky-600 active:scale-95 transition">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="6"/><path d="M8 14c2 3 6 3 8 0"/><path d="M8 9h.01M16 9h.01"/></svg>
                <span className="text-[9px] font-bold">이모티콘</span>
              </button>
              <button
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => { setShowDrawCanvas(true); setShowPlusMenu(false); }}
                className="flex flex-col items-center gap-1 w-14 py-2 rounded-[14px] bg-white border border-sky-200 shadow-md text-sky-600 active:scale-95 transition"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/>
                </svg>
                <span className="text-[9px] font-bold text-sky-500">손글씨</span>
              </button>
            </div>
          )}
          <button
            onClick={() => setShowPlusMenu((p) => !p)}
            className="w-8 h-8 rounded-full flex items-center justify-center transition shrink-0 text-lg font-black"
            style={showPlusMenu ? { background: `linear-gradient(135deg, ${accent.from}, ${accent.to})`, color: "#fff" } : { color: accent.from }}
          >
            {showPlusMenu ? "✕" : "+"}
          </button>
        </div>

        <input
          ref={msgInputRef}
          className="flex-1 min-w-0 w-0 bg-transparent px-2 text-[13.5px] outline-none text-gray-700 placeholder:text-gray-400 font-medium"
          placeholder={wordGame?.active && wordGame.lastChar ? `'${wordGame.lastChar}'(으)로 시작하는 단어` : "메시지 입력"}
          value={input}
          onChange={handleInputChange}
          onSelect={(e) => {
            const el = e.currentTarget;
            setHlSel({ start: el.selectionStart ?? 0, end: el.selectionEnd ?? 0 });
          }}
          onBlur={(e) => {
            setHlSel({ start: e.currentTarget.selectionStart ?? 0, end: e.currentTarget.selectionEnd ?? 0 });
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) { sendMessage(); setShowSpecialMenu(false); }
          }}
        />

        <div className="relative shrink-0">
          {showSpecialMenu && (
            <div className="absolute bottom-[56px] left-[-240px] right-0 z-50 animate-[fadeInUp_0.15s_ease]">
              <div className="bg-white rounded-[20px] shadow-xl border border-gray-100 p-3">
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { label: "끝말잇기", onClick: startWordGame, icon: <rect x="2" y="6" width="20" height="14" rx="6"/>, extraPaths: <><line x1="6" y1="13" x2="10" y2="13"/><line x1="8" y1="11" x2="8" y2="15"/><circle cx="16" cy="12" r="1" fill="currentColor"/><circle cx="18" cy="14" r="1" fill="currentColor"/></>, color: "text-sky-600 border-sky-100 bg-sky-50" },
                    { label: "오늘의 운세", onClick: openFortune, color: "text-purple-600 border-purple-100 bg-purple-50" },
                    { label: "초성 퀴즈", onClick: openChosungSetup, color: "text-violet-600 border-violet-100 bg-violet-50" },
                    { label: "369 게임", onClick: start369, color: "text-orange-600 border-orange-100 bg-orange-50" },
                  ].map(({ label, onClick, color }) => (
                    <button key={label} onMouseDown={(e) => e.preventDefault()} onClick={onClick}
                      className={`flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-[14px] border text-xs font-black whitespace-nowrap active:scale-95 transition ${color}`}>
                      {label}
                    </button>
                  ))}
                  <button onMouseDown={(e) => e.preventDefault()} onClick={drawLots}
                    className="col-span-2 flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-[14px] border text-xs font-black bg-yellow-50 border-yellow-100 text-yellow-600 active:scale-95 transition">
                    <UiDice5 aria-hidden="true" className="inline-block h-[1em] w-[1em] shrink-0 align-[-0.12em]" /> 제비뽑기
                  </button>
                </div>
              </div>
            </div>
          )}
          <button
            onClick={() => {
              if (input.trim()) { sendMessage(); }
              else { setShowSpecialMenu((p) => !p); }
            }}
            className="w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-all active:scale-90 font-black text-sm"
            style={input.trim() ? { background:`linear-gradient(135deg,${accent.from},${accent.to})`, boxShadow:`0 4px 16px ${accent.shadow}` } : { background:`${accent.ring}55`, color:accent.from }}
          >
            {input.trim() ? (
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="22" y1="2" x2="11" y2="13"/>
                <polygon points="22 2 15 22 11 13 2 9 22 2"/>
              </svg>
            ) : "#"}
          </button>
        </div>
        </div>
      </div>

      {ctxMenu && (
        <div
          className="fixed z-50"
          style={{
            top: ctxMenu.y,
            left: ctxMenu.x,
          }}
        >
          <div className="w-44 bg-white rounded-3xl overflow-hidden">
            <div className="flex justify-around py-3 border-b">
              {REACTION_EMOJIS.map((emoji) => (
                <button
                  key={emoji}
                  onClick={() =>
                    toggleReaction(
                      ctxMenu.msgId,
                      emoji
                    )
                  }
                  className="text-xl hover:scale-125 transition"
                >
                  {emoji}
                </button>
              ))}
            </div>

            <button
              className="w-full px-4 py-3 text-left hover:bg-gray-50 text-sm"
              onClick={() => {
                setReplyTo({
                  id: ctxMenu.msg.id,
                  from: ctxMenu.msg.from,
                  content:
                    ctxMenu.msg.content,
                  type: ctxMenu.msg.type,
                  spoiler: ctxMenu.msg.spoiler || false,
                });

                setCtxMenu(null);
              }}
            >
              <UiReply aria-hidden="true" className="inline-block h-[1em] w-[1em] shrink-0 align-[-0.12em]" /> 답장
            </button>

              {ctxMenu.isMine && (
              <>
                <button
                  hidden={ctxMenu.msg.type === "sticker" || ctxMenu.msg.type === "bundle" || ctxMenu.msg.type === "appointment"}
                  className="w-full px-4 py-3 text-left hover:bg-gray-50 text-sm"
                  onClick={() =>
                    editMessage(
                      ctxMenu.msgId
                    )
                  }
                >
                  <UiPencil aria-hidden="true" className="inline-block h-[1em] w-[1em] shrink-0 align-[-0.12em]" /> 수정
                </button>

              </>
            )}
              <button
                  className="w-full px-4 py-3 text-left hover:bg-red-50 text-red-500 text-sm"
                  onClick={startDeleteSelection}
                >
                  <UiTrash2 aria-hidden="true" className="inline-block h-[1em] w-[1em] shrink-0 align-[-0.12em]" /> 삭제
                </button>
          </div>
        </div>
      )}
    </div>
  );

  const renderUserList = () => (
    <div className="flex flex-col h-full bg-gray-50">
      <div className="px-4 py-4 flex items-center justify-between">
        <div>
          <div className="text-xl font-black bg-yellow-200">
            WAGIE
          </div>

          <div className="text-xs text-gray-400 mt-0.5">
            실시간 채팅
          </div>
        </div>

        <button type="button" aria-label="사용자 검색" aria-expanded={showUserSearch} onClick={() => setShowUserSearch(open => !open)} className="grid size-10 shrink-0 place-items-center rounded-xl bg-white text-slate-700 shadow-sm transition hover:bg-sky-50 disabled:opacity-40"><Search size={20} aria-hidden="true" /></button>
      </div>

      {showUserSearch && (
        <div className="px-3 py-3">
          <input
            autoFocus
            type="search"
            aria-label="사용자 검색"
            className="w-full h-11 rounded-[16px] bg-white border border-sky-200 px-4 text-sm outline-none text-slate-800 placeholder:text-slate-400"
            placeholder="사용자 검색..."
            value={userSearch}
            onChange={event => setUserSearch(event.target.value)}
          />
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-3">
       {users
  .filter((u) => friendIds.has(u.nickname) && !hiddenDocs[u.id] && hidden.visible(u.id, u.nickname)
    && (!showUserSearch || u.nickname.toLocaleLowerCase().includes(userSearch.trim().toLocaleLowerCase())))
  .sort((a, b) => compareLatestChatTimes(lastMessages[a.id]?.time, lastMessages[b.id]?.time))
  .map((u) => (
          <SwipeUserItem
            key={u.id}
            u={u}
            isActive={
              currentChatUser?.id === u.id
            }
            isBlocked={isBlocked(u.id)}
            lastMessage={lastMessages[u.id]?.preview}
            lastMessageTime={lastMessages[u.id]?.time}
            unreadCount={
              unreadCounts[u.nickname] || 0
            }
            isHidden={!!hiddenDocs[u.id]}
            isMuted={!!mutedDocs[u.id]}
            isFavorite={!!favoriteDocs[u.id]}
            onClick={() => setCurrentChatUser(u)}
            onBlock={() => blockUser(u.nickname, u.id)}
            onHide={() => toggleHide(u.id, u.nickname)}
            onMute={() => toggleMute(u.id, u.nickname)}
            onFavorite={() => toggleFavorite(u.id, u.nickname)}
          />
        ))}
      </div>
    </div>
  );

  if (!authReady) return (
    <PageContainer>
      <LoadingScreen />
    </PageContainer>
  );

  const pendingRequest = friendRequests[0] ?? null;

  // 채팅 중: 모바일·데스크탑 모두 fixed inset-0 (PageContainer p-4 오버플로우 문제 방지)
  if (currentChatUser && !hiddenDocs[currentChatUser.id] && hidden.visible(currentChatUser.id, currentChatUser.nickname)) {
    return (
      <div className="fixed inset-0 z-40 flex flex-col" style={{ background: theme.bg }}>
        {pendingRequest && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
            <div className="bg-white rounded-2xl p-6 w-72 flex flex-col gap-4">
              <div className="text-center">
                <div className="text-2xl mb-2"><UiHand aria-hidden="true" className="inline-block h-[1em] w-[1em] shrink-0 align-[-0.12em]" /></div>
                <div className="font-bold text-gray-800 text-base">
                  {pendingRequest.fromNickname || pendingRequest.from}님이 친구를 요청했어요
                </div>
              </div>
              <div className="flex gap-3">
                <button onClick={() => acceptFriendRequest(pendingRequest)} className="flex-1 bg-sky-600 text-white py-2.5 rounded-xl font-semibold">수락</button>
                <button onClick={() => rejectFriendRequest(pendingRequest)} className="flex-1 bg-gray-100 text-gray-600 py-2.5 rounded-xl font-semibold">거절</button>
              </div>
            </div>
          </div>
        )}
        {renderChat()}
        {showStickerStudio && <StickerStudio onClose={() => setShowStickerStudio(false)} onSend={sendSticker} />}
      {showDrawCanvas && (
          <DrawingCanvas
            onSend={sendDrawing}
            onClose={() => setShowDrawCanvas(false)}
            accentFrom={accent.from}
            accentTo={accent.to}
          />
        )}
        {showChosungSetup && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40" onClick={() => setShowChosungSetup(false)}>
            <div className="mx-6 w-full max-w-sm bg-white rounded-3xl p-6 space-y-4" onClick={(e) => e.stopPropagation()}>
              <p className="font-black text-slate-800 text-lg"><UiCircleHelp aria-hidden="true" className="inline-block h-[1em] w-[1em] shrink-0 align-[-0.12em]" /> 초성 퀴즈 만들기</p>
              <div>
                <p className="text-xs font-bold text-gray-400 mb-1.5">초성 힌트 (상대에게 보여요)</p>
                <input value={chosungConsonants} onChange={(e) => setChosungConsonants(e.target.value)}
                  placeholder="예: ㅅㄹ" autoFocus
                  className="w-full h-11 rounded-2xl bg-gray-50 border border-gray-200 px-4 text-lg font-black tracking-[0.3em] text-center outline-none focus:ring-2 focus:ring-violet-200"/>
              </div>
              <div>
                <p className="text-xs font-bold text-gray-400 mb-1.5">정답 (나만 알고 있어요)</p>
                <input value={chosungAnswer} onChange={(e) => setChosungAnswer(e.target.value)}
                  placeholder="예: 사랑" onKeyDown={(e) => e.key === "Enter" && submitChosung()}
                  className="w-full h-11 rounded-2xl bg-gray-50 border border-gray-200 px-4 text-sm outline-none focus:ring-2 focus:ring-violet-200"/>
              </div>
              <button onClick={submitChosung} disabled={!chosungConsonants.trim() || !chosungAnswer.trim()}
                className="w-full h-12 rounded-2xl bg-violet-400 text-white font-black disabled:opacity-40 active:scale-95 transition">
                퀴즈 시작!
              </button>
            </div>
          </div>
        )}
        {showFortune && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm" onClick={() => { if (!fortuneSpinning) setShowFortune(false); }}>
            <div className="mx-6 w-full max-w-sm bg-white rounded-[32px] overflow-hidden shadow-2xl" onClick={(e) => e.stopPropagation()}>
              <div className="bg-gradient-to-br from-sky-400 to-cyan-400 px-6 py-6 text-center">
                <div className="flex items-center justify-center gap-1.5 mb-2">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="opacity-80">
                    <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
                  </svg>
                  <p className="text-white/80 text-xs font-black tracking-widest">오늘의 운세</p>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="opacity-80">
                    <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
                  </svg>
                </div>
                <div className={`text-7xl mb-2 ${fortuneSpinning ? "animate-[fortuneSpin_0.08s_linear_infinite]" : "animate-[fortuneReveal_0.4s_ease]"}`}>
                  <InterfaceText text={FORTUNES[fortuneIdx].emoji} />
                </div>
                <p className={`text-white font-black text-2xl ${fortuneSpinning ? "opacity-30" : "opacity-100 transition-opacity duration-300"}`}>
                  {fortuneSpinning ? "룰렛 돌리는 중..." : FORTUNES[fortuneIdx].title}
                </p>
              </div>
              <div className="px-6 py-5">
                {fortuneSpinning ? (
                  <div className="flex justify-center py-4">
                    <div className="flex gap-1.5">
                      {[0,1,2].map(i => (
                        <span key={i} className="w-2.5 h-2.5 rounded-full bg-sky-300" style={{animation:`typingDot 1.2s ease-in-out infinite`, animationDelay:`${i*200}ms`}} />
                      ))}
                    </div>
                  </div>
                ) : (
                  <>
                    <p className="text-slate-700 text-sm leading-relaxed text-center">{selectedFortune?.text}</p>
                    <button onClick={() => setShowFortune(false)} className="mt-5 w-full h-12 rounded-[16px] bg-sky-100 text-sky-600 font-black text-sm active:scale-95 transition">
                      확인 <UiSparkles aria-hidden="true" className="inline-block h-[1em] w-[1em] shrink-0 align-[-0.12em]" />
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        )}
        {showFireworks && <FireworksOverlay onClose={() => setShowFireworks(false)} />}
        {lightboxSrc && createPortal(
          <div
            className="fixed inset-0 z-[999999] bg-black/90 flex items-center justify-center"
            onClick={() => setLightboxSrc(null)}
          >
            <img
              src={lightboxSrc}
              alt="이미지"
              className="max-w-full max-h-full object-contain rounded-xl"
              onClick={(e) => e.stopPropagation()}
            />
            <button
              className="absolute top-5 right-5 w-9 h-9 rounded-full bg-white/20 text-white text-xl flex items-center justify-center"
              onClick={() => setLightboxSrc(null)}
            >✕</button>
          </div>,
          document.body
        )}
      </div>
    );
  }

  return (
    <PageContainer>
      {pendingRequest && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-white rounded-2xl p-6 w-72 flex flex-col gap-4">
            <div className="text-center">
              <div className="text-2xl mb-2"><UiHand aria-hidden="true" className="inline-block h-[1em] w-[1em] shrink-0 align-[-0.12em]" /></div>
              <div className="font-bold text-gray-800 text-base">
                {pendingRequest.fromNickname || pendingRequest.from}님이 친구를 요청했어요
              </div>
            </div>
            <div className="flex gap-3">
              <button onClick={() => acceptFriendRequest(pendingRequest)} className="flex-1 bg-sky-600 text-white py-2.5 rounded-xl font-semibold">수락</button>
              <button onClick={() => rejectFriendRequest(pendingRequest)} className="flex-1 bg-gray-100 text-gray-600 py-2.5 rounded-xl font-semibold">거절</button>
            </div>
            {friendRequests.length > 1 && (
              <div className="text-center text-xs text-gray-400">외 {friendRequests.length - 1}건 더 있어요</div>
            )}
          </div>
        </div>
      )}
      <div className="flex flex-col">{renderUserList()}</div>
      <style>{`
        @keyframes typingDot {
          0%, 60%, 100% { transform: translateY(0); opacity: 0.4; }
          30% { transform: translateY(-5px); opacity: 1; }
        }
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(4px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        @keyframes fadeInUp {
          from { opacity: 0; transform: translateY(8px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        @keyframes fortuneSpin {
          0%   { transform: scale(1) rotate(0deg); }
          50%  { transform: scale(1.1) rotate(10deg); }
          100% { transform: scale(1) rotate(0deg); }
        }
        @keyframes fortuneReveal {
          from { transform: scale(0.5) rotate(-15deg); opacity: 0; }
          to   { transform: scale(1) rotate(0deg); opacity: 1; }
        }
      `}</style>

      {lightboxSrc && createPortal(
        <div
          className="fixed inset-0 z-[999999] bg-black/90 flex items-center justify-center"
          onClick={() => setLightboxSrc(null)}
        >
          <img
            src={lightboxSrc}
            alt="이미지"
            className="max-w-full max-h-full object-contain rounded-xl"
            onClick={(e) => e.stopPropagation()}
          />
          <button
            className="absolute top-5 right-5 w-9 h-9 rounded-full bg-white/20 text-white text-xl flex items-center justify-center"
            onClick={() => setLightboxSrc(null)}
          >✕</button>
        </div>,
        document.body
      )}
    </PageContainer>
  );
}

const formatTime = (ts: any) => {
  if (!ts) return "";
  const d = ts?.toDate ? ts.toDate() : new Date(ts);
  return d.toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" });
};

const formatDateLabel = (ts: any) => {
  if (!ts) return "";
  const d = ts?.toDate ? ts.toDate() : new Date(ts);
  return d.toLocaleDateString("ko-KR", { year: "numeric", month: "long", day: "numeric" });
};
