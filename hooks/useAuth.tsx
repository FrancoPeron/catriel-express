
import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import firebase from 'firebase/compat/app';
import { auth, googleProvider, db } from '../firebase';
import { handleUserProfileCreation, getUserProfile } from '../services/userService';

// Define admin emails for initial role assignment on first login
const ADMIN_EMAILS = ['admin@example.com', 'otro-admin@example.com', 'francomatiasperon@gmail.com'];

interface AuthContextType {
  user: firebase.User | null;
  isAdmin: boolean;
  loading: boolean;
  login: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<firebase.User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged(async (firebaseUser) => {
      if (firebaseUser) {
        // Handle user profile in Firestore and check for roles/blocks
        await handleUserProfileCreation(firebaseUser, ADMIN_EMAILS);
        const userProfile = await getUserProfile(firebaseUser.uid);

        if (userProfile && (userProfile.isBlocked || userProfile.isDeleted)) {
            alert('Tu cuenta ha sido bloqueada o eliminada. Contacta a un administrador.');
            await auth.signOut();
            setUser(null);
            setIsAdmin(false);
        } else {
            setUser(firebaseUser);
            setIsAdmin(userProfile?.role === 'Admin');
        }
      } else {
        setUser(null);
        setIsAdmin(false);
      }
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  const login = async () => {
    try {
      await auth.signInWithPopup(googleProvider);
    } catch (error) {
      console.error("Error during Google sign-in:", error);
    }
  };

  const logout = async () => {
    try {
      await auth.signOut();
    } catch (error) {
      console.error("Error signing out:", error);
    }
  };

  const value = { user, isAdmin, loading, login, logout };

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
