// Ingreso con Google en la web: ventana emergente de Google (o cambio de página con el emulador).
import { GoogleAuthProvider, signInWithPopup, signInWithRedirect } from 'firebase/auth';
import { auth } from '../firebase';
import { emulatorHost } from '../emulatorConfig';

export const signInWithGoogle = async () => {
  // Con el emulador se entra cambiando de página: algunos navegadores (como el panel de Claude)
  // bloquean la ventana emergente de cuentas de prueba.
  if (emulatorHost) {
    await signInWithRedirect(auth, new GoogleAuthProvider());
    return;
  }
  await signInWithPopup(auth, new GoogleAuthProvider());
};
