export const metadata = {
  title: "WAGIE",
  manifest: "/manifest.json",
  icons: {
    icon: "/app-icons/duck-cap-32.png?v=1.5.24",
    apple: "/app-icons/duck-cap-180.png?v=1.5.24",
  },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: "no",
  viewportFit: "cover",
};

import localFont from "next/font/local";
import { ThemeProvider } from "next-themes";
import { FontProvider } from "./FontContext";
import { AppPaletteProvider } from "@/components/AppPalette";

import ServiceWorkerRegister from "@/components/ServiceWorkerRegister";
import FCMToken from "@/components/FCMToken";
import NativePush from "@/components/NativePush";
import NativePurchases from "@/components/NativePurchases";
import AccountModerationGate from "@/components/AccountModerationGate";
import AppBadge from "@/components/AppBadge";
import ActiveChatUsers from "@/components/ActiveChatUsers";
import { HiddenFriendsProvider } from "@/components/HiddenFriends";
import { AppInstallProvider } from "@/components/AppInstall";
import BirthdayNotification from "@/components/BirthdayNotification";
import FriendRequestPopup from "@/components/FriendRequestPopup";
import RoomInvitePopup from "@/components/RoomInvitePopup";
import IncomingVideoCall from "@/components/IncomingVideoCall";
import FloatingCharacter from "@/components/CharacterCompanion";

import "./globals.css";
import "./dark-mode.css";
import "./point-cosmetics.css";
import "./app-palette.css";
import { PointCosmeticsProvider } from "@/components/PointCosmetics";
import RecordAppVisit from "@/components/RecordAppVisit";

const geist = localFont({
  src: "./fonts/GeistVF.woff",
  variable: "--font-geist",
});

const noto = localFont({
  src: "./fonts/google/NotoSansKR-Variable.ttf", weight: "100 900", display: "swap", preload: false, variable: "--font-noto",
});
const mono = localFont({
  src: "./fonts/google/JetBrainsMono-Variable.ttf", weight: "100 800", display: "swap", preload: false, variable: "--font-mono",
});
const doHyeon = localFont({
  src: "./fonts/google/DoHyeon-Regular.ttf", weight: "400", display: "swap", preload: false, variable: "--font-dohyeon",
});
const brush = localFont({
  src: "./fonts/google/NanumBrushScript-Regular.ttf", weight: "400", display: "swap", preload: false, variable: "--font-brush",
});

export default function RootLayout({ children }) {
  return (
    <html lang="ko" suppressHydrationWarning>
      <body
        className={`
          ${geist.variable}
          ${noto.variable}
          ${mono.variable}
          ${doHyeon.variable}
          ${brush.variable}
          antialiased
        `}
      >
        <ThemeProvider attribute="class" storageKey="wagie-appearance" defaultTheme="light" enableSystem>
          <AppPaletteProvider><FontProvider>

            {/* 서비스 워커 */}
            <ServiceWorkerRegister />

            {/* FCM 초기화 */}
            <AccountModerationGate><HiddenFriendsProvider><ActiveChatUsers>
            <FCMToken />
            <NativePush />
            <NativePurchases />
            <RecordAppVisit />

            {/* 앱 아이콘 배지 */}
            <AppBadge />

            {/* 생일 알림 */}
            <BirthdayNotification />

            {/* 친구 요청 팝업 */}
            <FriendRequestPopup />

            {/* 채팅방 초대 팝업 */}
            <RoomInvitePopup />
            <IncomingVideoCall />

            <PointCosmeticsProvider><AppInstallProvider>{children}</AppInstallProvider></PointCosmeticsProvider>
            <FloatingCharacter />
            </ActiveChatUsers></HiddenFriendsProvider></AccountModerationGate>

          </FontProvider></AppPaletteProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
