import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAnalytics, isSupported } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-analytics.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyCFHO5xZCI6vCPx7W7v5HeerRENdtaK4Mw",
  authDomain: "turnosya-cd3db.firebaseapp.com",
  projectId: "turnosya-cd3db",
  storageBucket: "turnosya-cd3db.firebasestorage.app",
  messagingSenderId: "386497150988",
  appId: "1:386497150988:web:e1341acc85291d082aae29",
  measurementId: "G-GXCKT0E1VZ"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);

// Analytics solo funciona en http(s); si no está soportado, se omite
isSupported().then(ok => { if (ok) getAnalytics(app); });
