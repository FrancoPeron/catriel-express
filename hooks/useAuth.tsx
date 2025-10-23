import React, { createContext, useContext, useState, useEffect, ReactNode, useCallback } from 'react';
import firebase from 'firebase/compat/app';
import { auth, googleProvider } from '../firebase';
import { UserProfile } from '../types';
import { getUserProfile, handleUserProfileCreation } from '../services/userService';

const USER_PROFILE_KEY = 'catriel-express-user-profile';

interface AuthContextType {
  user: firebase.User | null;
  userProfile: UserProfile | null;
  setUserProfile: (profile: UserProfile | null) => void;
  isAdmin: boolean;
  loading: boolean;
  login: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<firebase.User | null>(null);
  const [userProfile, setInternalUserProfile] = useState<UserProfile | null>(() => {
    try {
        const item = window.localStorage.getItem(USER_PROFILE_KEY);
        return item ? JSON.parse(item) : null;
    } catch (error) {
        console.warn("Error reading user profile from localStorage", error);
        return null;
    }
  });
  const [loading, setLoading] = useState(true);

  const setUserProfile = useCallback((profile: UserProfile | null) => {
    setInternalUserProfile(profile);
    if (profile) {
        localStorage.setItem(USER_PROFILE_KEY, JSON.stringify(profile));
    } else {
        localStorage.removeItem(USER_PROFILE_KEY);
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      await auth.signOut();
      // Explicitly clear both user and profile on logout
      setUser(null); 
      setUserProfile(null); 
    } catch (error) {
      console.error("Error signing out:", error);
    }
  }, [setUserProfile]);

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged(async (firebaseUser) => {
        if (firebaseUser) {
            setUser(firebaseUser);
            // Trust the local cache first for a fast UI response
            const cachedProfile = userProfile;
            if (cachedProfile?.uid !== firebaseUser.uid) {
                // Clear profile if cached user doesn't match new firebase user
                setUserProfile(null);
            }
            
            // Always try to fetch the fresh profile when online
            if (navigator.onLine) {
                try {
                    await handleUserProfileCreation(firebaseUser, ['francomatiasperon@gmail.com']);
                    const freshProfile = await getUserProfile(firebaseUser.uid);

                    if (freshProfile && (freshProfile.isBlocked || freshProfile.isDeleted)) {
                        alert('Tu cuenta ha sido bloqueada o eliminada. Contacta a un administrador.');
                        await logout();
                    } else {
                        setUserProfile(freshProfile);
                    }
                } catch (err) {
                    console.error("Error fetching user profile, relying on cached version.", err);
                }
            }
            setLoading(false);
        } else {
            // This block runs when Firebase confirms the user is signed out.
            // If we are offline, we DO NOTHING. We assume the user is still logged in
            // and trust the data in localStorage.
            if (navigator.onLine) {
                setUser(null);
                setUserProfile(null);
            }
            // If offline, we just stop loading and let the app use the cached profile.
            setLoading(false);
        }
    });
    return unsubscribe;
  }, [setUserProfile, logout, userProfile]);

  const login = async () => {
    try {
      await auth.signInWithPopup(googleProvider);
    } catch (error) {
      console.error("Error during Google sign-in:", error);
    }
  };
  
  const isAdmin = userProfile?.role === 'Admin';
  const value = { user, userProfile, setUserProfile, isAdmin, loading, login, logout };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
