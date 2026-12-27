import { getApps, initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  getAuth,
  signOut,
} from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);

export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const BOOTSTRAPPED_ADMIN_EMAIL = '71riadi.red@gmail.com';
export const NIP_AUTH_DOMAIN = 'nip.bukunilai.app';

export function normalizeNipIdentifier(raw: string): string {
  return raw
    .trim()
    .replace(/\s+/g, '')
    .replace(/[^a-zA-Z0-9._-]/g, '')
    .toLowerCase();
}

export function isValidNipIdentifier(raw: string): boolean {
  const normalized = normalizeNipIdentifier(raw);
  return /^[a-z0-9][a-z0-9._-]{2,29}$/.test(normalized);
}

export function nipToAuthEmail(raw: string): string {
  return `${normalizeNipIdentifier(raw)}@${NIP_AUTH_DOMAIN}`;
}

export function isNipAuthEmail(email?: string | null): boolean {
  return Boolean(email && email.toLowerCase().endsWith(`@${NIP_AUTH_DOMAIN}`));
}

export function extractNipFromAuthEmail(email?: string | null): string {
  if (!email) return '';
  const lower = email.toLowerCase();
  const suffix = `@${NIP_AUTH_DOMAIN}`;
  return lower.endsWith(suffix) ? email.slice(0, -suffix.length) : email;
}

export function isAllowedSessionUser(user: {
  email?: string | null;
  emailVerified?: boolean;
  providerData?: { providerId: string }[];
}): boolean {
  if (user.emailVerified === true) return true;
  if (isNipAuthEmail(user.email)) {
    const providers = user.providerData || [];
    return providers.some((p) => p.providerId === 'password');
  }
  return false;
}

const ADMIN_ACCOUNT_HELPER_APP = 'bukunilai-admin-account-helper';

export async function createNipAuthAccountAsAdmin(
  nip: string,
  password: string,
): Promise<string> {
  const email = nipToAuthEmail(nip);
  const existing = getApps().find((a) => a.name === ADMIN_ACCOUNT_HELPER_APP);
  const helperApp = existing || initializeApp(firebaseConfig, ADMIN_ACCOUNT_HELPER_APP);
  const helperAuth = getAuth(helperApp);
  try {
    const cred = await createUserWithEmailAndPassword(helperAuth, email, password);
    return cred.user.uid;
  } finally {
    await signOut(helperAuth).catch(() => undefined);
  }
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function parseFriendlyError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('Quota exceeded')) {
    return 'Kuota harian database Firestore telah tercapai. Kuota akan direset pada tengah malam waktu Pasifik.';
  }
  if (raw.includes('Missing or insufficient permissions') || raw.includes('PERMISSION_DENIED')) {
    return 'Akses ditolak. Pastikan akun Anda memiliki izin yang sesuai dan telah disetujui Administrator.';
  }
  if (raw.includes('auth/operation-not-allowed')) {
    return 'Login NIP / NIY dengan kata sandi belum diaktifkan di Firebase Console. Buka Firebase Console > Authentication > Sign-in method lalu aktifkan Email/Password.';
  }
  if (
    raw.includes('auth/invalid-credential') ||
    raw.includes('auth/user-not-found') ||
    raw.includes('auth/wrong-password')
  ) {
    return 'NIP / NIY atau kata sandi tidak sesuai. Pastikan akun sudah diaktifkan dan periksa kembali data Anda.';
  }
  if (raw.includes('auth/email-already-in-use')) {
    return 'NIP / NIY ini sudah terdaftar. Silakan pindah ke tab Masuk menggunakan kata sandi Anda.';
  }
  if (raw.includes('auth/weak-password')) {
    return 'Kata sandi terlalu pendek. Gunakan minimal 6 karakter.';
  }
  if (raw.includes('auth/invalid-email')) {
    return 'Format NIP / NIY tidak valid. Gunakan huruf, angka, titik, atau tanda hubung (3–30 karakter).';
  }
  if (raw.includes('auth/too-many-requests')) {
    return 'Terlalu banyak percobaan login. Silakan tunggu beberapa menit sebelum mencoba kembali.';
  }
  if (raw.includes('auth/requires-recent-login')) {
    return 'Demi keamanan, silakan keluar lalu masuk kembali sebelum mengubah kata sandi.';
  }
  if (raw.includes('auth/popup-closed-by-user')) {
    return 'Jendela login Google ditutup sebelum proses selesai.';
  }
  if (raw.includes('auth/popup-blocked')) {
    return 'Popup login diblokir oleh browser. Izinkan popup untuk situs ini lalu coba kembali.';
  }
  if (raw.includes('auth/network-request-failed')) {
    return 'Koneksi internet terganggu. Periksa jaringan Anda lalu coba lagi.';
  }
  try {
    const parsed = JSON.parse(raw) as FirestoreErrorInfo;
    if (parsed.error) {
      return parsed.error.includes('permissions')
        ? 'Izin database tidak mencukupi untuk tindakan ini.'
        : parsed.error;
    }
  } catch {
    // plain message
  }
  return raw;
}

export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Firebase configuration error: the client is offline.');
    }
  }
}
