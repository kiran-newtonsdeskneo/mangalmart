import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: "AIzaSyAucRg2RWoi9VCUmP226hfES9gOyaiMLNU",
  authDomain: "mangalmart-e61c9.firebaseapp.com",
  projectId: "mangalmart-e61c9",
  storageBucket: "mangalmart-e61c9.firebasestorage.app",
  messagingSenderId: "257034533381",
  appId: "1:257034533381:web:3b1e0b82044904b9fd3a6c",
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
