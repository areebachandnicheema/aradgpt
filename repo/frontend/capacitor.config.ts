import type { CapacitorConfig } from '@capacitor/cli';

// This wraps the *deployed* ARAD GPT web app (Vercel URL) in a native shell,
// so the iOS/Android app always loads the live, up-to-date frontend — no
// separate native codebase to keep in sync. Swap `server.url` for your
// production domain before building for the app stores.
const config: CapacitorConfig = {
  appId: 'com.aradgpt.app',
  appName: 'ARAD GPT',
  webDir: 'public',
  server: {
    url: 'https://app.aradgpt.com',
    cleartext: false,
  },
  backgroundColor: '#050508',
};

export default config;
