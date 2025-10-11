
import { db } from '../firebase';
import firebase from 'firebase/compat/app';
import { UserProfile } from '../types';

const usersCollection = db.collection('users');

// This function is called from the auth hook on login
export const handleUserProfileCreation = async (user: firebase.User, adminEmails: string[]): Promise<void> => {
    const userRef = usersCollection.doc(user.uid);
    const snapshot = await userRef.get();

    if (!snapshot.exists) {
        // User is logging in for the first time, create a profile
        const initialRole = adminEmails.includes(user.email || '') ? 'Admin' : 'Empleado';
        const newUserProfile: UserProfile = {
            uid: user.uid,
            email: user.email || '',
            displayName: user.displayName || 'Sin Nombre',
            photoURL: user.photoURL || '',
            role: initialRole,
            isBlocked: false,
            isDeleted: false,
        };
        await userRef.set(newUserProfile);
    } else {
        // User exists, ensure the special user is an Admin.
        const userProfile = snapshot.data() as UserProfile;
        if (adminEmails.includes(userProfile.email)) {
            if (userProfile.role !== 'Admin') {
                await userRef.update({ role: 'Admin' });
            }
        }
    }
};

export const getUserProfile = async (uid: string): Promise<UserProfile | null> => {
    const userRef = usersCollection.doc(uid);
    const snapshot = await userRef.get();

    if (snapshot.exists) {
        return snapshot.data() as UserProfile;
    }
    return null;
};

export const getAllUsers = async (): Promise<UserProfile[]> => {
    const snapshot = await usersCollection.orderBy('displayName').get();
    return snapshot.docs
        .map(doc => doc.data() as UserProfile)
        .filter(user => !user.isDeleted); // Do not show soft-deleted users
};

export const updateUserRole = async (uid: string, role: 'Admin' | 'Empleado'): Promise<void> => {
    return usersCollection.doc(uid).update({ role });
};

export const toggleUserBlockStatus = async (uid: string, isBlocked: boolean): Promise<void> => {
    return usersCollection.doc(uid).update({ isBlocked });
};

export const softDeleteUser = async (uid: string): Promise<void> => {
    // We don't actually delete the user from Firebase Auth, just mark as deleted in our collection
    return usersCollection.doc(uid).update({ isDeleted: true, isBlocked: true });
};
