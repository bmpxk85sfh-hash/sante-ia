import type { ExpoConfig } from 'expo/config';

// Numéro de build fourni par GitHub Actions (1, 2, 3…) ; 0 en local.
const BUILD = process.env.BUILD_NUMBER ?? '0';

const config: ExpoConfig = {
  // Sans accent : Apple refuse les caractères spéciaux dans le nom d'App ID créé par SideStore.
  name: 'Sante IA',
  slug: 'sante-ia',
  version: `1.0.${BUILD}`,
  scheme: 'santeia', // permet au raccourci d'ouvrir santeia://import?...
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'dark',
  ios: {
    bundleIdentifier: 'com.tim.santeia',
    buildNumber: BUILD,
    supportsTablet: true,
    infoPlist: {
      ITSAppUsesNonExemptEncryption: false,
      LSApplicationQueriesSchemes: ['shortcuts'],
    },
  },
  plugins: [
    [
      '@kingstinct/react-native-healthkit',
      {
        NSHealthShareUsageDescription:
          "Santé IA lit ton sommeil, tes pas, ton activité et ta fréquence cardiaque au repos pour calculer ton bilan. Les données restent sur ton iPhone.",
        NSHealthUpdateUsageDescription: "Santé IA n'écrit rien dans Santé.",
        background: false,
      },
    ],
    // Notifications locales uniquement : pas de push (impossible avec un compte Apple gratuit).
    ['expo-notifications', { enableRemoteNotifications: false }],
  ],
};

export default config;
