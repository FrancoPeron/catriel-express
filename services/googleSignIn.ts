// Ingreso con Google en el teléfono: la cuenta se elige con el selector nativo de Android
// y con su token se inicia sesión en Firebase.
import { GoogleAuthProvider, signInWithCredential } from '@react-native-firebase/auth';
import { GoogleSignin, isSuccessResponse } from '@react-native-google-signin/google-signin';
import { auth } from '../firebase.native';

GoogleSignin.configure({
  webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
});

export const signInWithGoogle = async () => {
  await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
  const response = await GoogleSignin.signIn();
  if (!isSuccessResponse(response)) return;

  const { idToken } = await GoogleSignin.getTokens();
  if (!idToken) throw new Error('Google no devolvió el token de autenticación. Verificá el cliente OAuth web configurado.');
  await signInWithCredential(auth, GoogleAuthProvider.credential(idToken));
};

// Al cerrar sesión se olvida también la cuenta de Google del teléfono: así la próxima vez aparece el selector
// y se puede entrar con otra cuenta (si no, Google vuelve a entrar solo con la última).
export const signOutFromGoogle = async () => {
  try {
    await GoogleSignin.signOut();
  } catch (error) {
    console.warn('No se pudo cerrar la sesión de Google en el teléfono:', error);
  }
};
