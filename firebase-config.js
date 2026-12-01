
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAnalytics, isSupported } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-analytics.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
 
const firebaseConfig = {
  apiKey: "AIzaSyDSDo52FlkWoLBb2B1A0G3z2QVHILiBz-8",
  authDomain: "lacanchita-a77ba.firebaseapp.com",
  projectId: "lacanchita-a77ba",
  storageBucket: "lacanchita-a77ba.firebasestorage.app",
  messagingSenderId: "299075166580",
  appId: "1:299075166580:web:2e4e1be4bd5a431ca9cc21",
  measurementId: "G-LKQM1TS10P"
};
 
const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
 
// Analytics solo funciona en http(s); si no está soportado, se omite
isSupported().then(ok => { if (ok) getAnalytics(app); });
 
