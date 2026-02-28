// IMPORTANT: Replace these with your actual Firebase config values
// Same project as the admin panel — get from Firebase Console → Project Settings

import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getDatabase } from 'firebase/database';

const firebaseConfig = {
    apiKey: "AIzaSyDs0dIlUJ-3eLTOxiA5QpzLEUfZ5BOVraw",
    authDomain: "pachora-jalgaon-tracker.firebaseapp.com",
    databaseURL: "https://pachora-jalgaon-tracker-default-rtdb.asia-southeast1.firebasedatabase.app",
    projectId: "pachora-jalgaon-tracker",
    storageBucket: "pachora-jalgaon-tracker.firebasestorage.app",
    messagingSenderId: "934921741539",
    appId: "1:934921741539:web:6e9dd157721059d097d1d6"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getDatabase(app);
export default app;
