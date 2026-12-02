import { getApp, getApps, initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyDSDo52FlkWoLBb2B1A0G3z2QVHILiBz-8",
  authDomain: "lacanchita-a77ba.firebaseapp.com",
  projectId: "lacanchita-a77ba",
  storageBucket: "lacanchita-a77ba.firebasestorage.app",
  messagingSenderId: "299075166580",
  appId: "1:299075166580:web:2e4e1be4bd5a431ca9cc21",
  measurementId: "G-LKQM1TS10P",
};

let services;

export function getFirebaseServices() {
  if (typeof window === "undefined") {
    throw new Error("Firebase client services are only available in the browser.");
  }

  if (!services) {
    const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
    services = {
      auth: getAuth(app),
      db: getFirestore(app),
    };
  }

  return services;
}
