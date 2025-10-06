
// FIX: Import firebase compat modules to make the firebase global object available and typed.
import firebase from 'firebase/compat/app';
import 'firebase/compat/auth';
import 'firebase/compat/firestore';

// NOTE: This is a client-side app, so these keys are publicly visible.
// For production, configure Firebase security rules to protect your data.
const firebaseConfig = {
  apiKey: "AIzaSyBwXSRnWed-_Emj42qie1c6r4aR5xbgYEk",
  authDomain: "norte-d2b48.firebaseapp.com",
  projectId: "norte-d2b48",
  storageBucket: "norte-d2b48.firebasestorage.app",
  messagingSenderId: "103012817810",
  appId: "1:103012817810:web:903d818e5866b8f77cbf4b"
};

// Initialize Firebase
// Using compat libraries to match the CDN scripts in index.html
if (!firebase.apps.length) {
    firebase.initializeApp(firebaseConfig);
}

const auth = firebase.auth();
const db = firebase.firestore();
const googleProvider = new firebase.auth.GoogleAuthProvider();

export { auth, db, googleProvider };