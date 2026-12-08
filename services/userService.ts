import type { User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  setDoc,
  updateDoc,
} from '../lib/firestore';
import { db } from '../firebase';
import { UserProfile } from '../types';

const usersCollection = collection(db, 'users');
const ADMIN_EMAILS = ['francomatiasperon@gmail.com'];

export const isAdminEmail = (email?: string | null): boolean =>
  !!email && ADMIN_EMAILS.some(adminEmail => adminEmail.toLocaleLowerCase('es-AR') === email.toLocaleLowerCase('es-AR'));

export const handleUserProfileCreation = async (user: User, adminEmails: string[] = ADMIN_EMAILS): Promise<UserProfile> => {
  const userRef = doc(db, 'users', user.uid);
  const snapshot = await getDoc(userRef);
  if (!snapshot.exists()) {
    const profile: UserProfile = {
      uid: user.uid,
      email: user.email || '',
      displayName: user.displayName || 'Sin Nombre',
      photoURL: user.photoURL || '',
      role: adminEmails.some(email => email.toLocaleLowerCase('es-AR') === (user.email || '').toLocaleLowerCase('es-AR')) ? 'Admin' : 'Empleado',
      isBlocked: false,
      isDeleted: false,
    };
    await setDoc(userRef, profile);
    return profile;
  }

  const profile = snapshot.data() as UserProfile;
  if (adminEmails.some(email => email.toLocaleLowerCase('es-AR') === profile.email.toLocaleLowerCase('es-AR')) && profile.role !== 'Admin') {
    await updateDoc(userRef, { role: 'Admin' });
    return { ...profile, role: 'Admin' };
  }
  return profile;
};

export const getUserProfile = async (uid: string): Promise<UserProfile | null> => {
  const snapshot = await getDoc(doc(db, 'users', uid));
  return snapshot.exists() ? snapshot.data() as UserProfile : null;
};

export const getAllUsers = async (): Promise<UserProfile[]> => {
  const snapshot = await getDocs(query(usersCollection, orderBy('displayName')));
  return snapshot.docs
    .map(item => item.data() as UserProfile)
    .filter(user => !user.isDeleted);
};

export const updateUserRole = (uid: string, role: 'Admin' | 'Empleado'): Promise<void> =>
  updateDoc(doc(db, 'users', uid), { role });

export const toggleUserBlockStatus = (uid: string, isBlocked: boolean): Promise<void> =>
  updateDoc(doc(db, 'users', uid), { isBlocked });

export const softDeleteUser = (uid: string): Promise<void> =>
  updateDoc(doc(db, 'users', uid), { isDeleted: true, isBlocked: true });
