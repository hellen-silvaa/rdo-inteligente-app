import {
    type User,
    createUserWithEmailAndPassword,
    signOut as firebaseSignOut,
    onAuthStateChanged,
    reload,
    sendEmailVerification,
    sendPasswordResetEmail,
    signInWithEmailAndPassword,
} from 'firebase/auth';
import { type ReactNode, createContext, useContext, useEffect, useMemo, useState } from 'react';

import { auth, isFirebaseConfigured } from '@/services/firebase';

type AuthContextValue = {
  user: User | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<User>;
  signUp: (email: string, password: string) => Promise<User>;
  sendVerification: () => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  refreshUser: () => Promise<User | null>;
  signOut: () => Promise<void>;
};

const appResetUrl =
  process.env.EXPO_PUBLIC_APP_URL ?? 'https://projeto-rdo-8847c.web.app';

const actionCodeSettings = {
  url: `${appResetUrl}/login`,
  handleCodeInApp: false,
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isFirebaseConfigured) {
      setUser(null);
      setLoading(false);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setLoading(false);
    });

    return unsubscribe;
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      signIn: async (email, password) => {
        if (!isFirebaseConfigured) {
          throw new Error('Firebase não configurado no build atual. Reinstale o APK novo.');
        }
        const credential = await signInWithEmailAndPassword(auth, email, password);
        return credential.user;
      },
      signUp: async (email, password) => {
        if (!isFirebaseConfigured) {
          throw new Error('Firebase não configurado no build atual. Reinstale o APK novo.');
        }
        const credential = await createUserWithEmailAndPassword(auth, email, password);
        // A conta já existe neste ponto: falha no e-mail não pode derrubar o cadastro (há reenvio).
        await sendEmailVerification(credential.user, actionCodeSettings).catch(() => undefined);
        return credential.user;
      },
      sendVerification: async () => {
        if (!isFirebaseConfigured) {
          throw new Error('Firebase não configurado no build atual. Reinstale o APK novo.');
        }
        if (!auth.currentUser) {
          throw new Error('Usuário não autenticado.');
        }
        await sendEmailVerification(auth.currentUser, actionCodeSettings);
      },
      sendPasswordReset: async (email: string) => {
        if (!isFirebaseConfigured) {
          throw new Error('Firebase não configurado no build atual. Reinstale o APK novo.');
        }
        await sendPasswordResetEmail(auth, email, actionCodeSettings);
      },
      refreshUser: async () => {
        if (!isFirebaseConfigured) {
          setUser(null);
          return null;
        }
        if (!auth.currentUser) {
          setUser(null);
          return null;
        }
        await reload(auth.currentUser);
        // Renova o token para as regras do Firestore enxergarem o e-mail verificado.
        await auth.currentUser.getIdToken(true);
        const refreshed = auth.currentUser;
        setUser(refreshed);
        return refreshed;
      },
      signOut: async () => {
        if (!isFirebaseConfigured) {
          return;
        }
        await firebaseSignOut(auth);
      },
    }),
    [loading, user],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth deve ser usado dentro de AuthProvider.');
  }
  return context;
}
