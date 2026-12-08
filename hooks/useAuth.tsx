// Sesión del usuario: quién está conectado, su perfil (rol Admin o Empleado) e ingreso/salida con Google.
// El perfil se guarda en el dispositivo para que la app abra al instante sin esperar a Firestore.
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  onAuthStateChanged,
  signOut,
  User,
} from '../lib/auth';
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { auth } from '../firebase';
import { UserProfile } from '../types';
import { handleUserProfileCreation, isAdminEmail } from '../services/userService';
import { signInWithGoogle, signOutFromGoogle } from '../services/googleSignIn';
import { showAlert } from '../components/native';
import { copiarAlEmuladorSiSePidio } from '../services/copiarAlEmulador';

const USER_PROFILE_KEY = 'catriel-express-user-profile';
interface AuthContextType {
  user: User | null;
  userProfile: UserProfile | null;
  isAdmin: boolean;
  loading: boolean;
  login: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const cacheProfile = useCallback(async (profile: UserProfile | null) => {
    setUserProfile(profile);
    if (profile) {
      await AsyncStorage.setItem(USER_PROFILE_KEY, JSON.stringify(profile));
    } else {
      await AsyncStorage.removeItem(USER_PROFILE_KEY);
    }
  }, []);

  const logout = useCallback(async () => {
    await signOut(auth);
    await signOutFromGoogle();
    await cacheProfile(null);
  }, [cacheProfile]);

  useEffect(() => onAuthStateChanged(auth, async firebaseUser => {
    setUser(firebaseUser);
    if (firebaseUser) void copiarAlEmuladorSiSePidio(firebaseUser);
    if (!firebaseUser) {
      await cacheProfile(null);
      setLoading(false);
      return;
    }

    try {
      const cachedJson = await AsyncStorage.getItem(USER_PROFILE_KEY);
      const cached = cachedJson ? JSON.parse(cachedJson) as UserProfile : null;
      const hasCachedProfile = cached?.uid === firebaseUser.uid;
      if (hasCachedProfile) setUserProfile(cached);
      if (hasCachedProfile) setLoading(false);

      const freshProfile = await handleUserProfileCreation(firebaseUser);
      if (freshProfile.isBlocked || freshProfile.isDeleted) {
        showAlert('Cuenta no disponible', 'Tu cuenta ha sido bloqueada o eliminada. Contacta a un administrador.');
        await signOut(auth);
        await cacheProfile(null);
      } else {
        await cacheProfile(freshProfile);
      }
    } catch (error) {
      console.error('No se pudo actualizar el perfil del usuario:', error);
    } finally {
      setLoading(false);
    }
  }), [cacheProfile]);

  const login = useCallback(() => signInWithGoogle(), []);

  const value = useMemo(() => ({
    user,
    userProfile,
    isAdmin: userProfile?.role === 'Admin' || isAdminEmail(user?.email),
    loading,
    login,
    logout,
  }), [user, userProfile, loading, login, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return context;
};
