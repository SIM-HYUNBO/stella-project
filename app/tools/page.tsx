"use client";
import InterfaceText from "@/components/InterfaceText";
import { Bell as UiBell, KeyRound as UiKeyRound, RefreshCw as UiRefreshCw, Settings as UiSettings } from "lucide-react";


import { ChevronLeft as BackIcon } from "lucide-react";
import { navigateBack } from "@/lib/back-navigation";
import { useHiddenFriends } from "@/components/HiddenFriends";
import AppearanceSettings from "@/components/AppearanceSettings";
import AppPinScreen from "@/components/AppPinScreen";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { onAuthStateChanged, updateProfile } from "firebase/auth";
import { doc, getDoc, updateDoc, collection, query, where, getDocs, Timestamp, orderBy } from "firebase/firestore";
import { auth, db } from "@/app/firebase";
import TextAvatar from "@/components/TextAvatar";
import { setPushPreference } from "@/app/hooks/usePushSubscription";
import { ClearAIConsentButton } from "@/components/ClearAIConsentButton";

type UserInfo = {
  nickname: string;
  profileImage?: string | null;
  email?: string;
};

const THEMES = [
  { id: "sky",    label: "하늘" },
  { id: "violet", label: "보라" },
  { id: "pink",   label: "핑크" },
  { id: "mint",   label: "민트" },
  { id: "peach",  label: "피치" },
];

const ACCENT: Record<string, { from: string; to: string; ring: string }> = {
  sky:    { from: "#38bdf8", to: "#818cf8", ring: "#38bdf880" },
  violet: { from: "#a78bfa", to: "#f472b6", ring: "#a78bfa80" },
  pink:   { from: "#f472b6", to: "#fb923c", ring: "#f472b680" },
  mint:   { from: "#34d399", to: "#38bdf8", ring: "#34d39980" },
  peach:  { from: "#fb923c", to: "#f472b6", ring: "#fb923c80" },
};

function Toggle({ value, onChange }: { value: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      onClick={() => onChange(!value)}
      className={`relative w-12 h-6 rounded-full transition-colors duration-200 shrink-0 ${value ? "bg-sky-500" : "bg-gray-200"}`}
    >
      <span className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform duration-200 ${value ? "translate-x-[24px]" : "translate-x-0"}`} />
    </button>
  );
}

export default function SettingsPage() {
  const hidden = useHiddenFriends();
  const router = useRouter();
  const [user, setUser] = useState<UserInfo | null>(null);
  const [uid, setUid] = useState<string | null>(null);

  const [editMode, setEditMode] = useState(false);
  const [editNickname, setEditNickname] = useState("");
  const [saving, setSaving] = useState(false);

  const [notifications, setNotifications] = useState(false);
  const [appLock, setAppLock] = useState(false);
  const [sound, setSound] = useState(true);
  const [adminMode, setAdminMode] = useState(false);

  const [chatTheme, setChatTheme] = useState("sky");
  const [notificationsList, setNotifItems] = useState<any[]>([]);
  const notifItems = notificationsList.filter(item => hidden.visible(item.fromUid, item.from));
  const [showNotifCenter, setShowNotifCenter] = useState(false);

  const [showPinSetup, setShowPinSetup] = useState(false);
  const [newPin, setNewPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [pinStep, setPinStep] = useState<"enter" | "confirm">("enter");
  const [pinError, setPinError] = useState("");

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!firebaseUser) { router.replace("/login"); return; }
      setUid(firebaseUser.uid);
      const snap = await getDoc(doc(db, "users", firebaseUser.uid));
      if (snap.exists()) {
        const data = snap.data();
        setUser({
          nickname: data.nickname || "유저",
          profileImage: data.profileImage || null,
          email: firebaseUser.email || "",
        });
        setEditNickname(data.nickname || "");
        setNotifications(data.pushEnabled !== false && typeof Notification !== "undefined" && Notification.permission === "granted");
        const savedTheme = data.chatTheme || localStorage.getItem("globalChatTheme") || "sky";
        setChatTheme(savedTheme);
        localStorage.setItem("globalChatTheme", savedTheme);

        const nick = data.nickname || "유저";
        const monthAgo = Timestamp.fromMillis(Date.now() - 30 * 24 * 60 * 60 * 1000);
        const nSnap = await getDocs(
          query(collection(db, "notifications", nick, "items"),
            where("createdAt", ">=", monthAgo), orderBy("createdAt", "desc"))
        );
        setNotifItems(nSnap.docs.map(d => ({ id: d.id, ...d.data() })));
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    setAppLock(localStorage.getItem("appLockEnabled") === "true");
    setSound(localStorage.getItem("soundEnabled") !== "false");
    setAdminMode(localStorage.getItem("stellaAdminMode") === "true");
  }, []);

  const handleNotifications = async (v: boolean) => {
    try { await setPushPreference(v); setNotifications(v); }
    catch (e) { alert(e instanceof Error ? e.message : "알림 설정을 바꾸지 못했어."); }
  };

  const handleSound = (v: boolean) => {
    setSound(v);
    localStorage.setItem("soundEnabled", String(v));
  };

  const handleAdminMode = (v: boolean) => {
    setAdminMode(v);
    localStorage.setItem("stellaAdminMode", String(v));
  };

  const saveTheme = async (themeId: string) => {
    setChatTheme(themeId);
    localStorage.setItem("globalChatTheme", themeId);
    if (uid) await updateDoc(doc(db, "users", uid), { chatTheme: themeId });
  };

  const handleAppLock = (v: boolean) => {
    if (v) {
      setShowPinSetup(true);
      setNewPin(""); setConfirmPin(""); setPinStep("enter"); setPinError("");
    } else {
      setAppLock(false);
      localStorage.setItem("appLockEnabled", "false");
      localStorage.removeItem("appLockPin");
      sessionStorage.removeItem("appLockUnlocked");
    }
  };

  const pressPinKey = (digit: string) => {
    if (pinStep === "enter") {
      if (newPin.length >= 4) return;
      const next = newPin + digit;
      setNewPin(next);
      if (next.length === 4) setTimeout(() => setPinStep("confirm"), 200);
    } else {
      if (confirmPin.length >= 4) return;
      const next = confirmPin + digit;
      setConfirmPin(next);
      if (next.length === 4) {
        setTimeout(() => {
          if (next === newPin) {
            localStorage.setItem("appLockPin", next);
            localStorage.setItem("appLockEnabled", "true");
            sessionStorage.setItem("appLockUnlocked", "true");
            setAppLock(true);
            setShowPinSetup(false);
          } else {
            setPinError("PIN이 일치하지 않습니다");
            setConfirmPin("");
          }
        }, 100);
      }
    }
  };

  const delPinKey = () => {
    if (pinStep === "enter") setNewPin((p) => p.slice(0, -1));
    else setConfirmPin((p) => p.slice(0, -1));
    setPinError("");
  };

  const saveNickname = async () => {
    if (!uid || !editNickname.trim() || saving) return;
    const oldNickname = user?.nickname, newNickname = editNickname.trim();
    if (oldNickname === newNickname) { setEditMode(false); return; }
    setSaving(true);
    try {
      const idToken = await auth.currentUser?.getIdToken();
      const response = await fetch("/api/migrate-nickname", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken, from: oldNickname, to: newNickname }),
      });
      const result = await response.json();
      if (!response.ok || !result.ok) throw Error(result.error || "닉네임을 변경하지 못했어.");
      if (auth.currentUser) await updateProfile(auth.currentUser, { displayName: newNickname });
      setUser(prev => prev ? { ...prev, nickname: newNickname } : prev);
      setEditMode(false);
    } catch (e) { alert(e instanceof Error ? e.message : "닉네임을 변경하지 못했어."); }
    finally { setSaving(false); }
  };

  const navItems = [
    { icon: "🔑", label: "로그인 아이디 · 보안", path: "/tools/login-id" },
    { icon: "✦", label: "라이트 · 프리미엄", path: "/upgrade" },
    { icon: "ℹ️", label: "앱 정보", path: "/tools/appinfo" },
    { icon: "🛡️", label: "개인정보 처리방침", path: "/privacy" },
    { icon: "🔔", label: "알림",    path: "/no" },
    { icon: "👥", label: "친구",    path: "/fri" },
    { icon: "✍️", label: "글씨체", path: "/font" },
  ];

  const pinCurrent = pinStep === "enter" ? newPin : confirmPin;

  return (
    <main className="wagie-palette-shell relative min-h-screen bg-sky-50 dark:bg-[#101827]">
      {/* 배경 블롭 */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden z-0 dark:hidden">
        <div className="absolute -top-16 -left-16 w-72 h-72 rounded-full blur-3xl opacity-40" style={{ background: "#bae6fd" }}/>
        <div className="absolute top-1/3 -right-16 w-56 h-56 rounded-full blur-3xl opacity-30" style={{ background: "#e0f2fe" }}/>
        <div className="absolute -bottom-12 left-1/3 w-48 h-48 rounded-full blur-3xl opacity-30" style={{ background: "#dbeafe" }}/>
      </div>

      {/* 헤더 */}
      <div className="wagie-palette-bar flex items-center min-h-14 px-4 bg-white/70 backdrop-blur-xl border-b border-white/80 sticky top-0 z-20" style={{ paddingTop: "env(safe-area-inset-top)" }}>
        <button aria-label="뒤로가기" onClick={() => navigateBack(router)} className="jelly-control w-9 h-9 flex items-center justify-center rounded-xl bg-white/80 text-sky-600 font-bold text-lg mr-3 shadow-sm"><BackIcon aria-hidden="true" size={20} strokeWidth={1.8} className="inline-block shrink-0 align-middle" /></button>
        <span className="font-black text-slate-800 text-base"><UiSettings aria-hidden="true" className="inline-block h-[1em] w-[1em] shrink-0 align-[-0.12em]" /> 설정</span>
      </div>

      <div className="px-5 pt-5 pb-20 space-y-4 relative z-10">
        <AppearanceSettings />

        {/* 내 정보 */}
        <div className="jelly-panel bg-white/80 backdrop-blur-sm rounded-[20px] px-5 py-4">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-black text-gray-400 uppercase tracking-wider">내 정보</span>
            <button
              onClick={() => editMode ? saveNickname() : setEditMode(true)}
              disabled={saving}
              className="jelly-control px-3 py-1 rounded-xl bg-sky-50 hover:bg-sky-200 text-sky-600 text-xs font-black transition"
            >
              {saving ? "저장 중..." : editMode ? "저장" : "수정"}
            </button>
          </div>

          <div className="flex items-center gap-4">
            <div className="shrink-0">
              <TextAvatar nickname={user?.nickname || "유"} size={52} profileImage={user?.profileImage} />
            </div>
            <div className="flex-1 min-w-0">
              {editMode ? (
                <input
                  value={editNickname}
                  onChange={(e) => setEditNickname(e.target.value)}
                  className="jelly-input w-full font-black text-slate-800 text-base bg-sky-50 rounded-xl px-3 py-1.5 outline-none focus:ring-2 focus:ring-orange-200"
                  autoFocus
                  onKeyDown={(e) => e.key === "Enter" && saveNickname()}
                />
              ) : (
                <div className="font-black text-slate-800 text-base">{user?.nickname || "..."}</div>
              )}
              <div className="text-xs text-gray-400 mt-0.5 truncate">{user?.email || ""}</div>
            </div>
          </div>
        </div>

        {uid && <section className="jelly-panel space-y-3 rounded-[20px] bg-white/80 px-5 py-4" aria-label="계정 및 개인정보">
          <h2 className="text-sm font-bold text-slate-800">계정 및 개인정보</h2>
          <button type="button" onClick={() => router.push("/profile#delete-account")}
            className="block w-full rounded-xl bg-red-50 px-3 py-2.5 text-left text-sm font-bold text-red-700">
            계정 삭제
          </button>
          <ClearAIConsentButton uid={uid} />
        </section>}

        {/* 채팅 테마 */}
        <div className="jelly-panel bg-white/80 backdrop-blur-sm rounded-[20px] px-5 py-4">
          <span className="text-xs font-black text-gray-400 uppercase tracking-wider">채팅 테마</span>
          <div className="flex gap-3 mt-3">
            {THEMES.map(t => {
              const a = ACCENT[t.id];
              return (
                <button
                  key={t.id}
                  title={t.label}
                  onClick={() => saveTheme(t.id)}
                  className={`w-10 h-10 rounded-full transition-all ${chatTheme === t.id ? "scale-110" : "hover:scale-105"}`}
                  style={{
                    background: `linear-gradient(135deg, ${a.from}, ${a.to})`,
                    boxShadow: chatTheme === t.id
                      ? `0 0 0 3px white, 0 0 0 5px ${a.from}`
                      : "0 2px 8px rgba(0,0,0,0.15)",
                  }}
                />
              );
            })}
          </div>
        </div>

        {/* 앱 설정 토글 */}
        <div className="jelly-panel bg-white/80 backdrop-blur-sm rounded-[20px] overflow-hidden">
          <div className="px-5 py-3 border-b border-gray-50">
            <span className="text-xs font-black text-gray-400 uppercase tracking-wider">앱 설정</span>
          </div>

          {[
            { label: "푸쉬 알림", icon: "🔔", value: notifications, onChange: handleNotifications },
            { label: "앱 비밀번호", icon: "🔒", value: appLock, onChange: handleAppLock },
            { label: "소리", icon: "🔊", value: sound, onChange: handleSound },
          ].map(({ label, icon, value, onChange }, i, arr) => (
            <div
              key={label}
              className={`flex items-center justify-between px-5 py-4 ${i < arr.length - 1 ? "border-b border-gray-50" : ""}`}
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-yellow-200 flex items-center justify-center text-lg">
                  <InterfaceText text={icon} />
                </div>
                <span className="font-bold text-slate-800 text-sm">{label}</span>
              </div>
              <Toggle value={value} onChange={onChange} />
            </div>
          ))}
        </div>

        {/* 관리자 모드 (Stella 전용) */}
        {user?.nickname === "Stella" && (
          <div className="jelly-panel bg-white/80 backdrop-blur-sm rounded-[20px] overflow-hidden">
            <div className="px-5 py-3 border-b border-gray-50">
              <span className="text-xs font-black text-gray-400 uppercase tracking-wider">관리자</span>
            </div>
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-50">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-purple-100 flex items-center justify-center text-lg"><UiKeyRound aria-hidden="true" className="inline-block h-[1em] w-[1em] shrink-0 align-[-0.12em]" /></div>
                <div>
                  <span className="font-bold text-slate-800 text-sm block">관리자 모드</span>
                  <span className="text-xs text-gray-400">{adminMode ? "관리자 권한 활성화 중" : "일반 사용자 모드"}</span>
                </div>
              </div>
              <Toggle value={adminMode} onChange={handleAdminMode} />
            </div>
            <button
              onClick={async () => {
                if (!confirm("채팅방 멤버 목록의 '관리자' → 'Stella' 일괄 교체할까요?")) return;
                try {
                  const { getAuth } = await import("firebase/auth");
                  const idToken = await getAuth().currentUser?.getIdToken();
                  const res = await fetch("/api/migrate-nickname", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ idToken, from: "관리자", to: "Stella" }),
                  });
                  const data = await res.json();
                  if (data.ok) alert(`완료! ${data.updated}개 방 업데이트됨`);
                  else alert("오류: " + data.error);
                } catch (e: any) { alert("오류: " + e.message); }
              }}
              className="w-full flex items-center gap-3 px-5 py-4 active:bg-gray-50 transition"
            >
              <div className="w-9 h-9 rounded-xl bg-orange-50 flex items-center justify-center text-lg"><UiRefreshCw aria-hidden="true" className="inline-block h-[1em] w-[1em] shrink-0 align-[-0.12em]" /></div>
              <div className="text-left">
                <span className="font-bold text-slate-800 text-sm block">닉네임 일괄 교체</span>
                <span className="text-xs text-gray-400">채팅방 멤버의 &apos;관리자&apos; → &apos;Stella&apos;</span>
              </div>
            </button>
          </div>
        )}

        {/* 기능 버튼들 */}
        <div className="jelly-panel bg-white/80 backdrop-blur-sm rounded-[20px] overflow-hidden">
          <div className="px-5 py-3 border-b border-gray-50">
            <span className="text-xs font-black text-gray-400 uppercase tracking-wider">기능</span>
          </div>
          {navItems.map(({ icon, label, path }, i) => (
            <button
              key={path}
              onClick={() => router.push(path)}
              className={`w-full flex items-center justify-between px-5 py-4 active:bg-sky-50 transition ${i < navItems.length - 1 ? "border-b border-gray-50" : ""}`}
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-yellow-200 flex items-center justify-center text-lg"><InterfaceText text={icon} /></div>
                <span className="font-bold text-slate-800 text-sm">{label}</span>
              </div>
              <span className="text-orange-300 text-lg font-bold">›</span>
            </button>
          ))}
        </div>

        {/* 최근 알림 */}
        <div className="jelly-panel bg-white/80 backdrop-blur-sm rounded-[20px] overflow-hidden">
          <button
            onClick={() => setShowNotifCenter(v => !v)}
            className="w-full flex items-center justify-between px-5 py-4"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-sky-100 flex items-center justify-center text-lg"><UiBell aria-hidden="true" className="inline-block h-[1em] w-[1em] shrink-0 align-[-0.12em]" /></div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-slate-800 text-sm">최근 알림</span>
                {notifItems.length > 0 && (
                  <span className="bg-sky-400 text-white text-[10px] font-black px-1.5 py-0.5 rounded-full leading-none">
                    {notifItems.length}
                  </span>
                )}
              </div>
            </div>
            <span className="text-orange-300 text-lg font-bold transition-transform"
              style={{ display: "inline-block", transform: showNotifCenter ? "rotate(90deg)" : "rotate(0deg)" }}>
              ›
            </span>
          </button>

          {showNotifCenter && (
            <div className="border-t border-gray-50 px-4 py-3 space-y-2">
              {notifItems.length === 0 ? (
                <div className="py-4 text-center">
                  <p className="text-sm text-gray-400">최근 한 달 알림이 없어요</p>
                </div>
              ) : notifItems.map((n) => {
                const ts = n.createdAt?.seconds ? new Date(n.createdAt.seconds * 1000) : null;
                const timeStr = ts
                  ? ts.toLocaleDateString("ko-KR", { month: "short", day: "numeric" }) + " " +
                    ts.toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" })
                  : "";
                return (
                  <button key={n.id}
                    onClick={() => { if (n.url) router.push(n.url); }}
                    className="jelly-control w-full rounded-[14px] bg-sky-50 border border-sky-100 px-4 py-3 text-left active:scale-[0.98] transition-transform">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1">
                        <p className="text-[11px] font-black text-sky-500 mb-0.5">{n.from}</p>
                        <p className="text-slate-700 text-sm leading-snug">{n.message}</p>
                      </div>
                      <span className="text-[10px] text-slate-400 shrink-0 mt-0.5">{timeStr}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

      </div>

      {showPinSetup && <AppPinScreen
        title={pinStep === "enter" ? "새 비밀번호 설정" : "비밀번호 확인"}
        description={pinStep === "enter" ? "이 기기에서 사용할 비밀번호 4자리를 골라 줘." : "같은 비밀번호를 한 번 더 입력해 줘."}
        step={pinStep === "enter" ? 1 : 2} count={pinCurrent.length} error={pinError}
        onDigit={pressPinKey} onDelete={delPinKey} onClose={() => setShowPinSetup(false)}
      />}
    </main>
  );
}
