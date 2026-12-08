// Ingreso con Google en la web: ventana emergente de Google.
// Con el emulador se entra directo con una cuenta de prueba (ver abajo).
import { GoogleAuthProvider, signInWithCredential, signInWithPopup } from 'firebase/auth';
import { auth } from '../firebase';
import { emulatorHost } from '../emulatorConfig';
import { ADMIN_EMAILS } from './userService';

export const signInWithGoogle = async () => {
  if (emulatorHost) {
    // El emulador de Auth acepta un "token de Google" de prueba escrito a mano, así que no hace falta ni ventana
    // emergente ni cambio de página (el cambio de página no terminaba el ingreso en navegadores que bloquean el
    // almacenamiento de otros sitios, como el panel de Claude). Se entra como el administrador, siempre con la misma cuenta.
    const email = ADMIN_EMAILS[0];
    const testToken = JSON.stringify({ sub: `emulador-${email}`, email, email_verified: true, name: 'Administrador (emulador)' });
    await signInWithCredential(auth, GoogleAuthProvider.credential(testToken));
    return;
  }
  // select_account: Google siempre pregunta con qué cuenta entrar (para poder cambiar de cuenta).
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  await signInWithPopup(auth, provider);
};

// En la web no queda nada guardado de Google en la app: el selector aparece igual en el próximo ingreso.
export const signOutFromGoogle = async () => undefined;
