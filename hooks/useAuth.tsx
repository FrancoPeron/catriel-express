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
      setUserProfile(null); // Explicitly clear profile on logout
    } catch (error) {
      console.error("Error signing out:", error);
    }
  }, [setUserProfile]);

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged(async (firebaseUser) => {
        if (firebaseUser) {
            setUser(firebaseUser);
            // Immediately use cached profile if available, for offline startup
            const cachedProfileStr = localStorage.getItem(USER_PROFILE_KEY);
            if (cachedProfileStr) {
                const cachedProfile = JSON.parse(cachedProfileStr);
                if (cachedProfile.uid === firebaseUser.uid) {
                    setInternalUserProfile(cachedProfile);
                } else {
                    setUserProfile(null); // Mismatch, clear it
                }
            }
            
            // If online, fetch latest profile from Firestore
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
                    console.error("Error fetching user profile, using cached data if available.", err);
                }
            }
            setLoading(false);
        } else {
            // User is signed out.
            setUser(null);
            // Only clear the profile if we are ONLINE. 
            // This prevents logging out the user if the app starts or reloads offline.
            // The profile is explicitly cleared in the logout function anyway.
            if (navigator.onLine) {
                setUserProfile(null);
            }
            setLoading(false);
        }
    });
    return unsubscribe;
  }, [setUserProfile, logout]);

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
    {/* FIX: Corrected typo in closing tag from Auth-Context to AuthContext */}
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
