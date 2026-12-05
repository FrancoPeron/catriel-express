import { GoogleAuthProvider, signInWithPopup } from 'firebase/auth';
import { auth } from '../firebase';

export const signInWithGoogle = async () => {
  await signInWithPopup(auth, new GoogleAuthProvider());
};
