import ReactNativeAsyncStorage from '@react-native-async-storage/async-storage';
import { getApp, getApps, initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, initializeAuth } from 'firebase/auth';
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore';
import { Platform } from 'react-native';

function clean(value: string | undefined) {
  return value?.trim() ?? '';
}

const firebaseConfig = {
  apiKey: clean(process.env.EXPO_PUBLIC_FIREBASE_API_KEY),
  authDomain: clean(process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN),
  projectId: clean(process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID),
  storageBucket: clean(process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET),
  messagingSenderId: clean(process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID),
  appId: clean(process.env.EXPO_PUBLIC_FIREBASE_APP_ID),
};

export const isFirebaseConfigured = Object.values(firebaseConfig).every((value) => value.length > 0);

function getReactNativePersistence(storage: {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<void>;
  removeItem: (key: string) => Promise<void>;
}) {
  return class {
    static type: 'LOCAL' = 'LOCAL';
    readonly type: 'LOCAL' = 'LOCAL';

    async _isAvailable() {
      try {
        if (!storage) {
          return false;
        }

        const testKey = '__firebase_auth_storage_test__';
        await storage.setItem(testKey, '1');
        await storage.removeItem(testKey);
        return true;
      } catch {
        return false;
      }
    }

    _set(key: string, value: unknown) {
      return storage.setItem(key, JSON.stringify(value));
    }

    async _get<T>(key: string) {
      const json = await storage.getItem(key);
      return json ? (JSON.parse(json) as T) : null;
    }

    _remove(key: string) {
      return storage.removeItem(key);
    }

    _addListener() {
      return;
    }

    _removeListener() {
      return;
    }
  };
}

// Sem configuração usamos valores fictícios para o app abrir e mostrar o aviso, em vez de travar.
const app = getApps().length > 0
  ? getApp()
  : initializeApp(isFirebaseConfigured ? firebaseConfig : { apiKey: 'nao-configurado', projectId: 'demo-sem-config', appId: 'x' });

export const auth = (() => {
  // No navegador a persistência padrão (IndexedDB) é a correta.
  if (Platform.OS === 'web') {
    return getAuth(app);
  }

  try {
    return initializeAuth(app, {
      persistence: getReactNativePersistence(ReactNativeAsyncStorage),
    });
  } catch {
    return getAuth(app);
  }
})();

export const db = getFirestore(app);

// Modo de desenvolvimento: tudo roda no computador, sem tocar no Firebase real.
const emulatorHost = clean(process.env.EXPO_PUBLIC_EMULATOR_HOST);
const globalState = globalThis as { rdoEmulators?: boolean };
if (__DEV__ && emulatorHost && !globalState.rdoEmulators) {
  globalState.rdoEmulators = true;
  connectAuthEmulator(auth, `http://${emulatorHost}:9099`, { disableWarnings: true });
  connectFirestoreEmulator(db, emulatorHost, 8080);
}
