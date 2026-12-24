import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";

export const initializeFirebase = () => {
  if (getApps().length > 0) return;

  const projectId = process.env.FIREBASE_PROJECT_ID;

  // The Auth emulator issues unsigned tokens, so it must never be reachable
  // from a production deployment.
  if (process.env.FIREBASE_AUTH_EMULATOR_HOST) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("FIREBASE_AUTH_EMULATOR_HOST must not be set in production");
    }
    initializeApp({ projectId });
    return;
  }

  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n");
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;

  if (!projectId || !privateKey || !clientEmail) {
    throw new Error(
      "Missing Firebase Admin credentials. Set FIREBASE_PROJECT_ID, FIREBASE_PRIVATE_KEY and FIREBASE_CLIENT_EMAIL",
    );
  }

  initializeApp({ credential: cert({ projectId, privateKey, clientEmail }) });
};

// verifyIdToken checks the signature, expiry, audience and issuer.
export const verifyToken = (token) => getAuth().verifyIdToken(token);
