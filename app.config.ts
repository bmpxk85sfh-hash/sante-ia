import type { ExpoConfig } from 'expo/config';

// Les builds de diagnostic retirent certains modules natifs : on n'active leur plugin que s'ils sont installés.
const installed = (m: string) => {
  try {
    (require as unknown as { resolve(id: string): string }).resolve(`${m}/package.json`);
    return true;
  } catch {
    return false;
  }
};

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
    ...(installed('@kingstinct/react-native-healthkit') ? [[
      '@kingstinct/react-native-healthkit',
      {
        NSHealthShareUsageDescription:
          "Santé IA lit ton sommeil, tes pas, ton activité et ta fréquence cardiaque au repos pour calculer ton bilan. Les données restent sur ton iPhone.",
        NSHealthUpdateUsageDescription: "Santé IA n'écrit rien dans Santé.",
        background: false,
      },
    ] as [string, unknown]] : []),
    // Notifications locales uniquement : pas de push (impossible avec un compte Apple gratuit).
    ...(installed('expo-notifications')
      ? [['expo-notifications', { enableRemoteNotifications: false }] as [string, unknown]]
      : []),
  ],
};

export default config;
