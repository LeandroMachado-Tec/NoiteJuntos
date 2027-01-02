import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.noitejuntos.app',
  appName: 'Noite Juntos',
  webDir: 'dist',
  server: {
    // http://localhost é tratado como origem segura pelo WebView (WebRTC,
    // microfone e MediaStreamTrackGenerator continuam disponíveis) e permite
    // conectar ao WebSocket local (ws://127.0.0.1) que recebe a captura de tela.
    androidScheme: 'http',
    cleartext: true,
  },
};

export default config;
