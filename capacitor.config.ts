import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.WAGIE.app',
  appName: 'WAGIE',
  webDir: 'native-shell',
  // Online native test shell: Next.js API routes continue running on the website.
  // iOS is currently an unsigned simulator build; App Store release needs separate signing and review preparation.
  // Release builds are blocked in android/app/build.gradle until bundled shipping is configured.
  server: {
    url: 'https://www.wagie.net',
    cleartext: false,
    allowNavigation: ['www.wagie.net', 'wagie.net'],
    errorPath: 'offline.html',
  },
  android: { allowMixedContent: false },
  plugins: { PushNotifications: { presentationOptions: [] } },
};

export default config;
