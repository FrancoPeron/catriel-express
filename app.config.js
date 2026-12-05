const environmentAliases = [
  ['EXPO_PUBLIC_FIREBASE_API_KEY', 'VITE_FIREBASE_API_KEY'],
  ['EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN', 'VITE_FIREBASE_AUTH_DOMAIN'],
  ['EXPO_PUBLIC_FIREBASE_PROJECT_ID', 'VITE_FIREBASE_PROJECT_ID'],
  ['EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET', 'VITE_FIREBASE_STORAGE_BUCKET'],
  ['EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID', 'VITE_FIREBASE_MESSAGING_SENDER_ID'],
  ['EXPO_PUBLIC_FIREBASE_APP_ID', 'VITE_FIREBASE_APP_ID'],
];

for (const [expoVariable, viteVariable] of environmentAliases) {
  if (!process.env[expoVariable] && process.env[viteVariable]) {
    process.env[expoVariable] = process.env[viteVariable];
  }
}

module.exports = ({ config }) => config;
