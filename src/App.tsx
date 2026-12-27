import React, { useCallback, useEffect, useState } from 'react';
import {
  EmailAuthProvider,
  User,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  reauthenticateWithCredential,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updatePassword,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  BarChart3,
  BookOpen,
  BookText,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  Menu,
  RefreshCw,
  School,
  Settings,
  UserCheck,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  OperationType,
  auth,
  createNipAuthAccountAsAdmin,
  db,
  extractNipFromAuthEmail,
  googleProvider,
  handleFirestoreError,
  isAllowedSessionUser,
  isNipAuthEmail,
  isValidNipIdentifier,
  nipToAuthEmail,
  parseFriendlyError,
  testConnection,
} from './lib/firebase';
import {
  AdminInviteRecord,
  AdminProfile,
  AttendanceRecord,
  CLASS_OPTIONS,
  ClassRecord,
  DEFAULT_BRANDING,
  DEFAULT_SETTINGS,
  Gender,
  GradeRecord,
  GradingSettings,
  LoginIdentifierLabel,
  PublicBranding,
  SUBJECT_OPTIONS,
  Semester,
  StudentRecord,
  SubjectRecord,
  TeacherInviteRecord,
  TeacherJournalRecord,
  TeacherProfile,
  TeacherRequestRecord,
  UserRole,
  buildGradeDocId,
  clampScore,
  computeJumlah,
  computeRataRata,
  sanitizeIdSegment,
  toEmailKey,
} from './types/academic';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoginView } from './components/LoginView';
import { PendingTeacherView } from './components/PendingTeacherView';
import { DashboardView } from './components/DashboardView';
import { GradesView } from './components/GradesView';
import { StudentsView } from './components/StudentsView';
import { ClassesView } from './components/ClassesView';
import { AttendanceSaveItem, AttendanceView } from './components/AttendanceView';
import { TeachersView } from './components/TeachersView';
import { SettingsView } from './components/SettingsView';
import { JournalFormPayload, JournalsView } from './components/JournalsView';
import { ReportsView } from './components/ReportsView';

type TabKey =
  | 'dashboard'
  | 'grades'
  | 'journals'
  | 'attendance'
  | 'reports'
  | 'students'
  | 'classes'
  | 'teachers'
  | 'settings';

interface ToastMessage {
  type: 'success' | 'error';
  text: string;
}

interface ConfirmDialogState {
  title: string;
  description: string;
  confirmLabel: string;
  onConfirm: () => Promise<void>;
}

const TAB_LABELS: Record<TabKey, string> = {
  dashboard: 'Dashboard',
  grades: 'Input Nilai',
  journals: 'Jurnal Guru',
  attendance: 'Presensi',
  reports: 'Rekap & Laporan',
  students: 'Data Siswa',
  classes: 'Data Kelas',
  teachers: 'Kelola Akun',
  settings: 'Pengaturan',
};

function MainApp() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<UserRole>('pending');
  const [selectedPortal, setSelectedPortal] = useState<'admin' | 'teacher'>('teacher');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [teacherProfile, setTeacherProfile] = useState<TeacherProfile | null>(null);
  const [teacherRequest, setTeacherRequest] = useState<TeacherRequestRecord | null>(null);
  const [submittingRequest, setSubmittingRequest] = useState(false);

  const [activeTab, setActiveTab] = useState<TabKey>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [classes, setClasses] = useState<ClassRecord[]>([]);
  const [subjects, setSubjects] = useState<SubjectRecord[]>([]);
  const [grades, setGrades] = useState<GradeRecord[]>([]);
  const [journals, setJournals] = useState<TeacherJournalRecord[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [teachers, setTeachers] = useState<TeacherProfile[]>([]);
  const [teacherInvites, setTeacherInvites] = useState<TeacherInviteRecord[]>([]);
  const [admins, setAdmins] = useState<AdminProfile[]>([]);
  const [adminInvites, setAdminInvites] = useState<AdminInviteRecord[]>([]);
  const [teacherRequests, setTeacherRequests] = useState<TeacherRequestRecord[]>([]);
  const [settings, setSettings] = useState<GradingSettings>(DEFAULT_SETTINGS);
  const [branding, setBranding] = useState<PublicBranding>(DEFAULT_BRANDING);
  const [sidebarLogoError, setSidebarLogoError] = useState(false);

  const [dataLoading, setDataLoading] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogState | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const showToast = useCallback((type: 'success' | 'error', text: string) => {
    setToast({ type, text });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    void testConnection();
    const loadPublicBranding = async () => {
      try {
        const snap = await getDoc(doc(db, 'publicConfig', 'branding'));
        if (snap.exists()) {
          const raw = snap.data() as Partial<PublicBranding>;
          const rawLabel = raw.loginIdentifierLabel;
          const validLabel: LoginIdentifierLabel =
            rawLabel === 'NIP' || rawLabel === 'NIY' ? rawLabel : 'NIP / NIY';
          setBranding({
            schoolName: raw.schoolName || DEFAULT_BRANDING.schoolName,
            academicYear: raw.academicYear || DEFAULT_BRANDING.academicYear,
            semester: raw.semester === 'Genap' ? 'Genap' : 'Ganjil',
            schoolLogoUrl: typeof raw.schoolLogoUrl === 'string' ? raw.schoolLogoUrl : '',
            footerText:
              typeof raw.footerText === 'string' ? raw.footerText : DEFAULT_BRANDING.footerText,
            loginNipEnabled: raw.loginNipEnabled !== false,
            loginAllowSelfRegister: raw.loginAllowSelfRegister !== false,
            loginGoogleEnabled: raw.loginGoogleEnabled !== false,
            loginIdentifierLabel: validLabel,
            loginHelperNote: typeof raw.loginHelperNote === 'string' ? raw.loginHelperNote : '',
          });
        }
      } catch {
        // Fallback silently to DEFAULT_BRANDING if not yet configured
      }
    };
    void loadPublicBranding();
  }, []);

  useEffect(() => {
    setSidebarLogoError(false);
  }, [settings.schoolLogoUrl]);

  const loadWorkspaceData = useCallback(
    async (currentRole: UserRole) => {
      if (currentRole !== 'admin' && currentRole !== 'teacher') return;
      setDataLoading(true);
      try {
        const settingsRef = doc(db, 'settings', 'grading');
        const studentsQ = query(collection(db, 'students'), limit(200));
        const classesQ = query(collection(db, 'classes'), limit(100));
        const subjectsQ = query(collection(db, 'subjects'), limit(100));
        const gradesQ = query(collection(db, 'grades'), limit(500));
        const journalsQ = query(collection(db, 'journals'), limit(300));
        const attendanceQ = query(collection(db, 'attendance'), limit(1500));

        const [
          settingsSnap,
          studentsSnap,
          classesSnap,
          subjectsSnap,
          gradesSnap,
          journalsSnap,
          attendanceSnap,
        ] = await Promise.all([
          getDoc(settingsRef).catch((err) => handleFirestoreError(err, OperationType.GET, 'settings/grading')),
          getDocs(studentsQ).catch((err) => handleFirestoreError(err, OperationType.LIST, 'students')),
          getDocs(classesQ).catch((err) => handleFirestoreError(err, OperationType.LIST, 'classes')),
          getDocs(subjectsQ).catch((err) => handleFirestoreError(err, OperationType.LIST, 'subjects')),
          getDocs(gradesQ).catch((err) => handleFirestoreError(err, OperationType.LIST, 'grades')),
          getDocs(journalsQ).catch((err) => handleFirestoreError(err, OperationType.LIST, 'journals')),
          getDocs(attendanceQ).catch((err) => handleFirestoreError(err, OperationType.LIST, 'attendance')),
        ]);

        if (settingsSnap.exists()) {
          const raw = settingsSnap.data() as Partial<GradingSettings>;
          const validLabel: LoginIdentifierLabel =
            raw.loginIdentifierLabel === 'NIP' || raw.loginIdentifierLabel === 'NIY'
              ? raw.loginIdentifierLabel
              : 'NIP / NIY';
          const merged: GradingSettings = {
            ...DEFAULT_SETTINGS,
            ...raw,
            schoolLogoUrl: typeof raw.schoolLogoUrl === 'string' ? raw.schoolLogoUrl : '',
            footerText:
              typeof raw.footerText === 'string' ? raw.footerText : DEFAULT_BRANDING.footerText,
            loginNipEnabled: raw.loginNipEnabled !== false,
            loginAllowSelfRegister: raw.loginAllowSelfRegister !== false,
            loginGoogleEnabled: raw.loginGoogleEnabled !== false,
            loginIdentifierLabel: validLabel,
            loginHelperNote: typeof raw.loginHelperNote === 'string' ? raw.loginHelperNote : '',
          };
          setSettings(merged);
          setBranding({
            schoolName: merged.schoolName,
            academicYear: merged.academicYear,
            semester: merged.semester,
            schoolLogoUrl: merged.schoolLogoUrl,
            footerText: merged.footerText,
            loginNipEnabled: merged.loginNipEnabled,
            loginAllowSelfRegister: merged.loginAllowSelfRegister,
            loginGoogleEnabled: merged.loginGoogleEnabled,
            loginIdentifierLabel: merged.loginIdentifierLabel,
            loginHelperNote: merged.loginHelperNote,
          });
        } else {
          setSettings(DEFAULT_SETTINGS);
        }

        setStudents(
          studentsSnap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<StudentRecord, 'id'>),
          })),
        );

        setClasses(
          classesSnap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<ClassRecord, 'id'>),
          })),
        );

        setSubjects(
          subjectsSnap.docs.map((d) => {
            const raw = d.data() as Partial<SubjectRecord>;
            return {
              id: d.id,
              name: raw.name || '',
              code: typeof raw.code === 'string' ? raw.code : '',
              createdBy: raw.createdBy || '',
              createdAt: raw.createdAt,
              updatedAt: raw.updatedAt,
            };
          }),
        );

        setGrades(
          gradesSnap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<GradeRecord, 'id'>),
          })),
        );

        setJournals(
          journalsSnap.docs.map((d) => {
            const raw = d.data() as Partial<TeacherJournalRecord> & { notes?: string };
            return {
              id: d.id,
              date: raw.date || '',
              className: raw.className || '',
              subject: raw.subject || '',
              semester: raw.semester === 'Genap' ? 'Genap' : 'Ganjil',
              academicYear: raw.academicYear || DEFAULT_SETTINGS.academicYear,
              teacherName: raw.teacherName || 'Guru Pengajar',
              topic: raw.topic || '',
              activities: raw.activities || '',
              reflection: typeof raw.reflection === 'string' ? raw.reflection : '',
              followUp:
                typeof raw.followUp === 'string'
                  ? raw.followUp
                  : typeof raw.notes === 'string'
                    ? raw.notes
                    : '',
              createdBy: raw.createdBy || '',
              updatedBy: raw.updatedBy || '',
              createdAt: raw.createdAt,
              updatedAt: raw.updatedAt,
            };
          }),
        );

        setAttendance(
          attendanceSnap.docs.map((d) => {
            const raw = d.data() as Partial<AttendanceRecord>;
            return {
              id: d.id,
              studentId: raw.studentId || '',
              studentName: raw.studentName || '',
              studentNis: raw.studentNis || '',
              className: raw.className || '',
              date: raw.date || '',
              semester: raw.semester === 'Genap' ? 'Genap' : 'Ganjil',
              academicYear: raw.academicYear || DEFAULT_SETTINGS.academicYear,
              status:
                raw.status === 'I' || raw.status === 'S' || raw.status === 'A' ? raw.status : 'H',
              note: typeof raw.note === 'string' ? raw.note : '',
              createdBy: raw.createdBy || '',
              updatedBy: raw.updatedBy || '',
              createdAt: raw.createdAt,
              updatedAt: raw.updatedAt,
            };
          }),
        );

        if (currentRole === 'admin') {
          const teachersQ = query(collection(db, 'teachers'), limit(100));
          const teacherInvitesQ = query(collection(db, 'teacherInvites'), limit(100));
          const adminsQ = query(collection(db, 'admins'), limit(100));
          const adminInvitesQ = query(collection(db, 'adminInvites'), limit(100));
          const requestsQ = query(collection(db, 'teacherRequests'), limit(100));
          const [teachersSnap, teacherInvitesSnap, adminsSnap, adminInvitesSnap, requestsSnap] =
            await Promise.all([
              getDocs(teachersQ).catch((err) => handleFirestoreError(err, OperationType.LIST, 'teachers')),
              getDocs(teacherInvitesQ).catch((err) =>
                handleFirestoreError(err, OperationType.LIST, 'teacherInvites'),
              ),
              getDocs(adminsQ).catch((err) => handleFirestoreError(err, OperationType.LIST, 'admins')),
              getDocs(adminInvitesQ).catch((err) =>
                handleFirestoreError(err, OperationType.LIST, 'adminInvites'),
              ),
              getDocs(requestsQ).catch((err) =>
                handleFirestoreError(err, OperationType.LIST, 'teacherRequests'),
              ),
            ]);

          setTeachers(
            teachersSnap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<TeacherProfile, 'id'>),
            })),
          );
          setTeacherInvites(
            teacherInvitesSnap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<TeacherInviteRecord, 'id'>),
            })),
          );
          setAdmins(
            adminsSnap.docs.map((d) => {
              const raw = d.data() as Partial<AdminProfile>;
              return {
                id: d.id,
                userId: raw.userId || d.id,
                fullName: raw.fullName || 'Administrator',
                nip: raw.nip || '',
                status: raw.status || 'active',
                grantedBy: raw.grantedBy || '',
                createdAt: raw.createdAt,
                updatedAt: raw.updatedAt,
              };
            }),
          );
          setAdminInvites(
            adminInvitesSnap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<AdminInviteRecord, 'id'>),
            })),
          );
          setTeacherRequests(
            requestsSnap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<TeacherRequestRecord, 'id'>),
            })),
          );
        }
      } catch (err) {
        showToast('error', parseFriendlyError(err));
      } finally {
        setDataLoading(false);
      }
    },
    [showToast],
  );

  const resolveUserRole = useCallback(
    async (firebaseUser: User) => {
      if (!isAllowedSessionUser(firebaseUser)) {
        setRole('unverified');
        return;
      }

      if (
        firebaseUser.emailVerified &&
        firebaseUser.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()
      ) {
        setRole('admin');
        setTeacherProfile(null);
        setTeacherRequest(null);
        await loadWorkspaceData('admin');
        return;
      }

      try {
        const adminSnap = await getDoc(doc(db, 'admins', firebaseUser.uid));
        if (adminSnap.exists()) {
          const adminData = adminSnap.data() as Partial<AdminProfile>;
          if (!adminData.status || adminData.status === 'active') {
            setRole('admin');
            setTeacherProfile(null);
            setTeacherRequest(null);
            await loadWorkspaceData('admin');
            return;
          }
        }
      } catch {
        // Not an admin, continue resolving invites / teacher status
      }

      // Check pre-registered admin invite for automatic claim on first login (Google verified only)
      if (firebaseUser.emailVerified && firebaseUser.email) {
        const emailKey = toEmailKey(firebaseUser.email);
        try {
          const adminInviteSnap = await getDoc(doc(db, 'adminInvites', emailKey));
          if (adminInviteSnap.exists()) {
            const invite = adminInviteSnap.data() as Omit<AdminInviteRecord, 'id'>;
            if (
              invite.status === 'pending' &&
              invite.email.toLowerCase() === firebaseUser.email.toLowerCase()
            ) {
              const claimBatch = writeBatch(db);
              claimBatch.set(doc(db, 'admins', firebaseUser.uid), {
                userId: firebaseUser.uid,
                fullName: invite.fullName,
                nip: invite.nip || '',
                status: 'active',
                grantedBy: emailKey,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
              claimBatch.update(doc(db, 'adminInvites', emailKey), {
                status: 'claimed',
                claimedUid: firebaseUser.uid,
                updatedAt: serverTimestamp(),
              });
              await claimBatch.commit();
              setRole('admin');
              setTeacherProfile(null);
              setTeacherRequest(null);
              await loadWorkspaceData('admin');
              return;
            }
          }
        } catch {
          // No matching admin invite
        }
      }

      try {
        const teacherSnap = await getDoc(doc(db, 'teachers', firebaseUser.uid));
        if (teacherSnap.exists()) {
          const data = { id: teacherSnap.id, ...(teacherSnap.data() as Omit<TeacherProfile, 'id'>) };
          setTeacherProfile(data);
          if (data.status === 'active') {
            setRole('teacher');
            await loadWorkspaceData('teacher');
            return;
          }
        }
      } catch {
        // Continue to teacher invite / request check
      }

      // Check pre-registered teacher invite for automatic claim on first login (Google verified only)
      if (firebaseUser.emailVerified && firebaseUser.email) {
        const emailKey = toEmailKey(firebaseUser.email);
        try {
          const teacherInviteSnap = await getDoc(doc(db, 'teacherInvites', emailKey));
          if (teacherInviteSnap.exists()) {
            const invite = teacherInviteSnap.data() as Omit<TeacherInviteRecord, 'id'>;
            if (
              invite.status === 'pending' &&
              invite.email.toLowerCase() === firebaseUser.email.toLowerCase()
            ) {
              const claimBatch = writeBatch(db);
              claimBatch.set(doc(db, 'teachers', firebaseUser.uid), {
                userId: firebaseUser.uid,
                fullName: invite.fullName,
                nip: invite.nip || '',
                subject: invite.subject,
                className: invite.className,
                status: 'active',
                approvedBy: emailKey,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
              claimBatch.update(doc(db, 'teacherInvites', emailKey), {
                status: 'claimed',
                claimedUid: firebaseUser.uid,
                updatedAt: serverTimestamp(),
              });
              await claimBatch.commit();
              setTeacherProfile({
                id: firebaseUser.uid,
                userId: firebaseUser.uid,
                fullName: invite.fullName,
                nip: invite.nip || '',
                subject: invite.subject,
                className: invite.className,
                status: 'active',
                approvedBy: emailKey,
              });
              setRole('teacher');
              await loadWorkspaceData('teacher');
              return;
            }
          }
        } catch {
          // No matching teacher invite
        }
      }

      try {
        const reqSnap = await getDoc(doc(db, 'teacherRequests', firebaseUser.uid));
        if (reqSnap.exists()) {
          setTeacherRequest({
            id: reqSnap.id,
            ...(reqSnap.data() as Omit<TeacherRequestRecord, 'id'>),
          });
        } else {
          setTeacherRequest(null);
        }
      } catch {
        setTeacherRequest(null);
      }

      setRole('pending');
    },
    [loadWorkspaceData],
  );

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthError(null);
      if (!nextUser) {
        setRole('pending');
        setTeacherProfile(null);
        setTeacherRequest(null);
        setStudents([]);
        setClasses([]);
        setSubjects([]);
        setGrades([]);
        setJournals([]);
        setAttendance([]);
        setTeachers([]);
        setTeacherInvites([]);
        setAdmins([]);
        setAdminInvites([]);
        setTeacherRequests([]);
        setAuthReady(true);
        return;
      }

      void resolveUserRole(nextUser).finally(() => setAuthReady(true));
    });
    return unsubscribe;
  }, [resolveUserRole]);

  const handleGoogleLogin = async () => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      if (selectedPortal === 'admin') {
        const email = cred.user.email?.toLowerCase();
        if (email !== BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()) {
          const adminSnap = await getDoc(doc(db, 'admins', cred.user.uid)).catch(() => null);
          if (!adminSnap || !adminSnap.exists()) {
            setAuthError(
              'Akun Google ini bukan akun Administrator. Anda akan diarahkan ke formulir akses Guru.',
            );
          }
        }
      }
    } catch (err) {
      setAuthError(parseFriendlyError(err));
    } finally {
      setAuthLoading(false);
    }
  };

  const handleNipLogin = async (nip: string, password: string) => {
    setAuthError(null);
    if (!isValidNipIdentifier(nip)) {
      setAuthError('Format NIP / NIY tidak valid (3–30 karakter huruf, angka, titik, atau tanda hubung).');
      return;
    }
    setAuthLoading(true);
    try {
      const authEmail = nipToAuthEmail(nip);
      const cred = await signInWithEmailAndPassword(auth, authEmail, password);
      if (selectedPortal === 'admin') {
        const adminSnap = await getDoc(doc(db, 'admins', cred.user.uid)).catch(() => null);
        if (!adminSnap || !adminSnap.exists()) {
          setAuthError(
            'Akun NIP / NIY ini belum terdaftar sebagai Administrator. Anda diarahkan sesuai peran akun Anda.',
          );
        }
      }
    } catch (err) {
      setAuthError(parseFriendlyError(err));
    } finally {
      setAuthLoading(false);
    }
  };

  const handleNipRegister = async (nip: string, password: string) => {
    setAuthError(null);
    if (!isValidNipIdentifier(nip)) {
      setAuthError('Format NIP / NIY tidak valid (3–30 karakter huruf, angka, titik, atau tanda hubung).');
      return;
    }
    setAuthLoading(true);
    try {
      const authEmail = nipToAuthEmail(nip);
      await createUserWithEmailAndPassword(auth, authEmail, password);
      showToast('success', 'Akun NIP / NIY berhasil diaktifkan. Silakan ajukan akses ke Admin.');
    } catch (err) {
      setAuthError(parseFriendlyError(err));
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
      setActiveTab('dashboard');
      setMobileMenuOpen(false);
    } catch (err) {
      showToast('error', parseFriendlyError(err));
    }
  };

  const handleSubmitTeacherRequest = async (payload: {
    fullName: string;
    nip: string;
    subject: string;
    className: string;
  }) => {
    if (!user || !user.email) return;
    setSubmittingRequest(true);
    const docPath = `teacherRequests/${user.uid}`;
    try {
      await setDoc(doc(db, 'teacherRequests', user.uid), {
        userId: user.uid,
        email: user.email,
        fullName: payload.fullName,
        nip: payload.nip,
        subject: payload.subject,
        className: payload.className,
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setTeacherRequest({
        id: user.uid,
        userId: user.uid,
        email: user.email,
        fullName: payload.fullName,
        nip: payload.nip,
        subject: payload.subject,
        className: payload.className,
        status: 'pending',
      });
      showToast('success', 'Permintaan akses guru berhasil dikirim ke Admin.');
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.CREATE, docPath);
      } catch (wrapped) {
        showToast('error', parseFriendlyError(wrapped));
      }
    } finally {
      setSubmittingRequest(false);
    }
  };

  const handleSaveStudent = async (payload: {
    id?: string;
    nis: string;
    name: string;
    className: string;
    gender: Gender;
    homeroom?: string;
  }) => {
    if (!user) return;
    const targetId = payload.id || `std_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const path = `students/${targetId}`;
    const trimmedHomeroom = payload.homeroom?.trim();
    const existingClass = classes.find((c) => c.name === payload.className);
    const shouldSyncHomeroom =
      trimmedHomeroom !== undefined &&
      (existingClass ? trimmedHomeroom !== (existingClass.homeroom || '') : trimmedHomeroom.length > 0);
    const classDocId =
      existingClass?.id || `cls_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

    try {
      const batch = writeBatch(db);
      if (payload.id) {
        const relatedGrades = grades.filter((g) => g.studentId === targetId);
        batch.update(doc(db, 'students', targetId), {
          nis: payload.nis,
          name: payload.name,
          className: payload.className,
          gender: payload.gender,
          updatedAt: serverTimestamp(),
        });
        relatedGrades.forEach((g) => {
          batch.update(doc(db, 'grades', g.id), {
            studentName: payload.name,
            studentNis: payload.nis,
            className: payload.className,
            updatedBy: user.uid,
            updatedAt: serverTimestamp(),
          });
        });

        if (shouldSyncHomeroom) {
          if (existingClass) {
            batch.update(doc(db, 'classes', classDocId), {
              name: payload.className,
              homeroom: trimmedHomeroom!,
              updatedAt: serverTimestamp(),
            });
          } else {
            batch.set(doc(db, 'classes', classDocId), {
              name: payload.className,
              homeroom: trimmedHomeroom!,
              createdBy: user.uid,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        }

        await batch.commit();

        setStudents((prev) =>
          prev.map((s) =>
            s.id === targetId
              ? { ...s, nis: payload.nis, name: payload.name, className: payload.className, gender: payload.gender }
              : s,
          ),
        );
        if (relatedGrades.length > 0) {
          setGrades((prev) =>
            prev.map((g) =>
              g.studentId === targetId
                ? {
                    ...g,
                    studentName: payload.name,
                    studentNis: payload.nis,
                    className: payload.className,
                    updatedBy: user.uid,
                  }
                : g,
            ),
          );
        }
        if (shouldSyncHomeroom) {
          setClasses((prev) =>
            existingClass
              ? prev.map((c) =>
                  c.id === classDocId ? { ...c, homeroom: trimmedHomeroom! } : c,
                )
              : [
                  ...prev,
                  {
                    id: classDocId,
                    name: payload.className,
                    homeroom: trimmedHomeroom!,
                    createdBy: user.uid,
                  },
                ],
          );
        }
        showToast('success', `Data siswa ${payload.name} berhasil diperbarui.`);
      } else {
        batch.set(doc(db, 'students', targetId), {
          nis: payload.nis,
          name: payload.name,
          className: payload.className,
          gender: payload.gender,
          createdBy: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        if (shouldSyncHomeroom) {
          if (existingClass) {
            batch.update(doc(db, 'classes', classDocId), {
              name: payload.className,
              homeroom: trimmedHomeroom!,
              updatedAt: serverTimestamp(),
            });
          } else {
            batch.set(doc(db, 'classes', classDocId), {
              name: payload.className,
              homeroom: trimmedHomeroom!,
              createdBy: user.uid,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        }

        await batch.commit();
        setStudents((prev) => [
          ...prev,
          {
            id: targetId,
            nis: payload.nis,
            name: payload.name,
            className: payload.className,
            gender: payload.gender,
            createdBy: user.uid,
          },
        ]);
        if (shouldSyncHomeroom) {
          setClasses((prev) =>
            existingClass
              ? prev.map((c) =>
                  c.id === classDocId ? { ...c, homeroom: trimmedHomeroom! } : c,
                )
              : [
                  ...prev,
                  {
                    id: classDocId,
                    name: payload.className,
                    homeroom: trimmedHomeroom!,
                    createdBy: user.uid,
                  },
                ],
          );
        }
        showToast('success', `Siswa ${payload.name} berhasil ditambahkan.`);
      }
    } catch (err) {
      try {
        handleFirestoreError(err, payload.id ? OperationType.UPDATE : OperationType.CREATE, path);
      } catch (wrapped) {
        showToast('error', parseFriendlyError(wrapped));
        throw new Error(parseFriendlyError(wrapped));
      }
    }
  };

  const handleDeleteStudent = async (student: StudentRecord) => {
    setConfirmDialog({
      title: 'Hapus Data Siswa',
      description: `Hapus siswa ${student.name} (NIS ${student.nis}) beserta seluruh nilai terkait? Tindakan ini tidak dapat dibatalkan.`,
      confirmLabel: 'Hapus Permanen',
      onConfirm: async () => {
        const batch = writeBatch(db);
        batch.delete(doc(db, 'students', student.id));
        const relatedGrades = grades.filter((g) => g.studentId === student.id);
        relatedGrades.forEach((g) => batch.delete(doc(db, 'grades', g.id)));
        try {
          await batch.commit();
          setStudents((prev) => prev.filter((s) => s.id !== student.id));
          setGrades((prev) => prev.filter((g) => g.studentId !== student.id));
          showToast('success', `Siswa ${student.name} berhasil dihapus.`);
        } catch (err) {
          try {
            handleFirestoreError(err, OperationType.DELETE, `students/${student.id}`);
          } catch (wrapped) {
            showToast('error', parseFriendlyError(wrapped));
          }
        }
      },
    });
  };

  const handleSaveClass = async (payload: {
    id?: string;
    oldName?: string;
    name: string;
    homeroom: string;
  }) => {
    if (!user) return;
    const trimmedName = payload.name.trim();
    const trimmedHomeroom = payload.homeroom.trim();
    const targetId = payload.id || `cls_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const path = `classes/${targetId}`;

    const oldName = payload.oldName?.trim();
    const shouldRename = Boolean(oldName && oldName !== trimmedName);

    try {
      const affectedStudents = shouldRename ? students.filter((s) => s.className === oldName) : [];
      const affectedGrades = shouldRename ? grades.filter((g) => g.className === oldName) : [];
      const affectedAttendance = shouldRename
        ? attendance.filter((a) => a.className === oldName)
        : [];
      const affectedJournals = shouldRename
        ? journals.filter(
            (j) => j.className === oldName && (role === 'admin' || j.createdBy === user.uid),
          )
        : [];
      const affectedTeachers =
        shouldRename && role === 'admin' ? teachers.filter((t) => t.className === oldName) : [];
      const affectedInvites =
        shouldRename && role === 'admin'
          ? teacherInvites.filter((inv) => inv.className === oldName)
          : [];

      const batch = writeBatch(db);
      const newlyMaterialized: ClassRecord[] = [];

      // If Firestore classes collection is still empty, materialize built-in CLASS_OPTIONS
      // so renaming or adding a class cleanly replaces placeholder defaults.
      if (classes.length === 0) {
        CLASS_OPTIONS.forEach((defaultName) => {
          if (shouldRename && defaultName.toLowerCase() === oldName?.toLowerCase()) {
            return;
          }
          if (!payload.id && defaultName.toLowerCase() === trimmedName.toLowerCase()) {
            return;
          }
          const seedId = `cls_${sanitizeIdSegment(defaultName)}`;
          batch.set(doc(db, 'classes', seedId), {
            name: defaultName,
            homeroom: '',
            createdBy: user.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          newlyMaterialized.push({
            id: seedId,
            name: defaultName,
            homeroom: '',
            createdBy: user.uid,
          });
        });
      }

      if (payload.id) {
        batch.update(doc(db, 'classes', targetId), {
          name: trimmedName,
          homeroom: trimmedHomeroom,
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(doc(db, 'classes', targetId), {
          name: trimmedName,
          homeroom: trimmedHomeroom,
          createdBy: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      affectedStudents.forEach((s) => {
        batch.update(doc(db, 'students', s.id), {
          className: trimmedName,
          updatedAt: serverTimestamp(),
        });
      });

      affectedGrades.forEach((g) => {
        batch.update(doc(db, 'grades', g.id), {
          className: trimmedName,
          updatedBy: user.uid,
          updatedAt: serverTimestamp(),
        });
      });

      affectedAttendance.forEach((a) => {
        batch.update(doc(db, 'attendance', a.id), {
          className: trimmedName,
          updatedBy: user.uid,
          updatedAt: serverTimestamp(),
        });
      });

      affectedJournals.forEach((j) => {
        batch.update(doc(db, 'journals', j.id), {
          className: trimmedName,
          updatedBy: user.uid,
          updatedAt: serverTimestamp(),
        });
      });

      affectedTeachers.forEach((t) => {
        batch.update(doc(db, 'teachers', t.id), {
          className: trimmedName,
          updatedAt: serverTimestamp(),
        });
      });

      affectedInvites.forEach((inv) => {
        batch.update(doc(db, 'teacherInvites', inv.id), {
          className: trimmedName,
          updatedAt: serverTimestamp(),
        });
      });

      await batch.commit();

      setClasses((prev) => {
        const base = prev.length === 0 ? newlyMaterialized : prev;
        if (payload.id) {
          return base.map((c) =>
            c.id === targetId ? { ...c, name: trimmedName, homeroom: trimmedHomeroom } : c,
          );
        }
        return [
          ...base,
          { id: targetId, name: trimmedName, homeroom: trimmedHomeroom, createdBy: user.uid },
        ];
      });

      if (shouldRename && oldName) {
        setStudents((prev) =>
          prev.map((s) => (s.className === oldName ? { ...s, className: trimmedName } : s)),
        );
        setGrades((prev) =>
          prev.map((g) =>
            g.className === oldName ? { ...g, className: trimmedName, updatedBy: user.uid } : g,
          ),
        );
        if (affectedAttendance.length > 0) {
          setAttendance((prev) =>
            prev.map((a) =>
              a.className === oldName ? { ...a, className: trimmedName, updatedBy: user.uid } : a,
            ),
          );
        }
        if (affectedJournals.length > 0) {
          const updatedIds = new Set(affectedJournals.map((j) => j.id));
          setJournals((prev) =>
            prev.map((j) =>
              updatedIds.has(j.id) ? { ...j, className: trimmedName, updatedBy: user.uid } : j,
            ),
          );
        }
        if (affectedTeachers.length > 0) {
          setTeachers((prev) =>
            prev.map((t) => (t.className === oldName ? { ...t, className: trimmedName } : t)),
          );
        }
        if (affectedInvites.length > 0) {
          setTeacherInvites((prev) =>
            prev.map((inv) =>
              inv.className === oldName ? { ...inv, className: trimmedName } : inv,
            ),
          );
        }
      }

      showToast(
        'success',
        shouldRename
          ? `Kelas ${oldName} diubah menjadi ${trimmedName}.`
          : payload.id
            ? `Kelas ${trimmedName} berhasil diperbarui.`
            : `Kelas ${trimmedName} berhasil ditambahkan.`,
      );
    } catch (err) {
      try {
        handleFirestoreError(err, payload.id ? OperationType.UPDATE : OperationType.CREATE, path);
      } catch (wrapped) {
        const msg = parseFriendlyError(wrapped);
        showToast('error', msg);
        throw new Error(msg);
      }
    }
  };

  const handleBatchSaveAttendance = async (items: AttendanceSaveItem[]) => {
    if (!user || items.length === 0) return;
    try {
      const existingMap = new Map<string, AttendanceRecord>();
      attendance.forEach((a) => existingMap.set(a.id, a));

      const batch = writeBatch(db);
      const savedRecords: AttendanceRecord[] = [];

      items.forEach((item) => {
        const ref = doc(db, 'attendance', item.id);
        const existing = existingMap.get(item.id);
        const trimmedNote = item.note.trim().slice(0, 200);
        if (existing) {
          batch.update(ref, {
            studentName: item.studentName,
            studentNis: item.studentNis,
            className: item.className,
            date: item.date,
            semester: item.semester,
            academicYear: item.academicYear,
            status: item.status,
            note: trimmedNote,
            updatedBy: user.uid,
            updatedAt: serverTimestamp(),
          });
          savedRecords.push({
            ...existing,
            studentName: item.studentName,
            studentNis: item.studentNis,
            className: item.className,
            date: item.date,
            semester: item.semester,
            academicYear: item.academicYear,
            status: item.status,
            note: trimmedNote,
            updatedBy: user.uid,
          });
        } else {
          batch.set(ref, {
            studentId: item.studentId,
            studentName: item.studentName,
            studentNis: item.studentNis,
            className: item.className,
            date: item.date,
            semester: item.semester,
            academicYear: item.academicYear,
            status: item.status,
            note: trimmedNote,
            createdBy: user.uid,
            updatedBy: user.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          savedRecords.push({
            id: item.id,
            studentId: item.studentId,
            studentName: item.studentName,
            studentNis: item.studentNis,
            className: item.className,
            date: item.date,
            semester: item.semester,
            academicYear: item.academicYear,
            status: item.status,
            note: trimmedNote,
            createdBy: user.uid,
            updatedBy: user.uid,
          });
        }
      });

      await batch.commit();

      setAttendance((prev) => {
        const nextMap = new Map<string, AttendanceRecord>();
        prev.forEach((a) => nextMap.set(a.id, a));
        savedRecords.forEach((r) => nextMap.set(r.id, r));
        return Array.from(nextMap.values());
      });

      showToast('success', `Presensi ${items.length} siswa berhasil disimpan.`);
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.WRITE, 'attendance');
      } catch (wrapped) {
        const msg = parseFriendlyError(wrapped);
        showToast('error', msg);
        throw new Error(msg);
      }
    }
  };

  const handleSaveSubject = async (payload: {
    id?: string;
    oldName?: string;
    name: string;
    code: string;
  }) => {
    if (!user) return;
    const trimmedName = payload.name.trim();
    const trimmedCode = payload.code.trim().toUpperCase();
    const targetId = payload.id || `sbj_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const path = `subjects/${targetId}`;

    try {
      const oldName = payload.oldName;
      const shouldRename = Boolean(oldName && oldName !== trimmedName);
      const affectedGrades = shouldRename ? grades.filter((g) => g.subject === oldName) : [];
      const affectedJournals = shouldRename ? journals.filter((j) => j.subject === oldName) : [];
      const affectedTeachers =
        shouldRename && role === 'admin' ? teachers.filter((t) => t.subject === oldName) : [];
      const affectedTeacherInvites =
        shouldRename && role === 'admin'
          ? teacherInvites.filter((inv) => inv.subject === oldName)
          : [];

      if (
        shouldRename &&
        role !== 'admin' &&
        affectedJournals.some((j) => j.createdBy !== user.uid)
      ) {
        throw new Error(
          `Mapel "${oldName}" digunakan pada jurnal guru lain. Minta Administrator untuk mengubah nama mapel ini.`,
        );
      }

      const needsSeed = subjects.length === 0;
      const defaultEntriesToSeed: SubjectRecord[] = needsSeed
        ? SUBJECT_OPTIONS.filter(
            (opt) =>
              opt.toLowerCase() !== trimmedName.toLowerCase() &&
              (!oldName || opt.toLowerCase() !== oldName.toLowerCase()),
          ).map((opt) => ({
            id: `sbj_def_${sanitizeIdSegment(opt)}`,
            name: opt,
            code: '',
            createdBy: user.uid,
          }))
        : [];

      const totalOps =
        1 +
        defaultEntriesToSeed.length +
        affectedGrades.length +
        affectedJournals.length +
        affectedTeachers.length +
        affectedTeacherInvites.length;

      if (totalOps > 490) {
        throw new Error(
          `Perubahan nama mapel melibatkan terlalu banyak data sekaligus (${totalOps} catatan). Hubungi Administrator.`,
        );
      }

      const batch = writeBatch(db);
      defaultEntriesToSeed.forEach((entry) => {
        batch.set(doc(db, 'subjects', entry.id), {
          name: entry.name,
          code: entry.code,
          createdBy: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      if (payload.id) {
        batch.update(doc(db, 'subjects', targetId), {
          name: trimmedName,
          code: trimmedCode,
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(doc(db, 'subjects', targetId), {
          name: trimmedName,
          code: trimmedCode,
          createdBy: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      affectedGrades.forEach((g) => {
        batch.update(doc(db, 'grades', g.id), {
          subject: trimmedName,
          updatedBy: user.uid,
          updatedAt: serverTimestamp(),
        });
      });

      affectedJournals.forEach((j) => {
        batch.update(doc(db, 'journals', j.id), {
          subject: trimmedName,
          updatedBy: user.uid,
          updatedAt: serverTimestamp(),
        });
      });

      affectedTeachers.forEach((t) => {
        batch.update(doc(db, 'teachers', t.id), {
          subject: trimmedName,
          approvedBy: user.uid,
          updatedAt: serverTimestamp(),
        });
      });

      affectedTeacherInvites.forEach((inv) => {
        batch.update(doc(db, 'teacherInvites', inv.id), {
          subject: trimmedName,
          updatedAt: serverTimestamp(),
        });
      });

      await batch.commit();

      setSubjects((prev) => {
        if (needsSeed) {
          return [
            ...defaultEntriesToSeed,
            { id: targetId, name: trimmedName, code: trimmedCode, createdBy: user.uid },
          ];
        }
        if (payload.id) {
          return prev.map((s) =>
            s.id === targetId ? { ...s, name: trimmedName, code: trimmedCode } : s,
          );
        }
        return [
          ...prev,
          { id: targetId, name: trimmedName, code: trimmedCode, createdBy: user.uid },
        ];
      });

      if (shouldRename && oldName) {
        setGrades((prev) =>
          prev.map((g) =>
            g.subject === oldName ? { ...g, subject: trimmedName, updatedBy: user.uid } : g,
          ),
        );
        setJournals((prev) =>
          prev.map((j) =>
            j.subject === oldName ? { ...j, subject: trimmedName, updatedBy: user.uid } : j,
          ),
        );
        if (affectedTeachers.length > 0) {
          setTeachers((prev) =>
            prev.map((t) =>
              t.subject === oldName ? { ...t, subject: trimmedName, approvedBy: user.uid } : t,
            ),
          );
        }
        if (affectedTeacherInvites.length > 0) {
          setTeacherInvites((prev) =>
            prev.map((inv) =>
              inv.subject === oldName ? { ...inv, subject: trimmedName } : inv,
            ),
          );
        }
      }

      showToast(
        'success',
        shouldRename
          ? `Mapel ${oldName} diubah menjadi ${trimmedName}.`
          : payload.id
            ? `Mapel ${trimmedName} berhasil diperbarui.`
            : `Mapel ${trimmedName} berhasil ditambahkan.`,
      );
    } catch (err) {
      if (
        err instanceof Error &&
        (err.message.includes('jurnal guru lain') || err.message.includes('terlalu banyak data'))
      ) {
        showToast('error', err.message);
        throw err;
      }
      try {
        handleFirestoreError(err, payload.id ? OperationType.UPDATE : OperationType.CREATE, path);
      } catch (wrapped) {
        const msg = parseFriendlyError(wrapped);
        showToast('error', msg);
        throw new Error(msg);
      }
    }
  };

  const handleDeleteSubject = async (subject: SubjectRecord) => {
    if (!user) return;
    const usedGrades = grades.filter((g) => g.subject === subject.name).length;
    const usedJournals = journals.filter((j) => j.subject === subject.name).length;
    if (usedGrades > 0 || usedJournals > 0) {
      showToast(
        'error',
        `Mapel ${subject.name} masih digunakan (${usedGrades} nilai · ${usedJournals} jurnal). Pindahkan atau hapus data terkait terlebih dahulu.`,
      );
      return;
    }

    const totalCurrent = subjects.length > 0 ? subjects.length : SUBJECT_OPTIONS.length;
    if (totalCurrent <= 1) {
      showToast('error', 'Minimal harus ada 1 mata pelajaran aktif di dalam sistem.');
      return;
    }

    setConfirmDialog({
      title: 'Hapus Mata Pelajaran',
      description: `Hapus mapel ${subject.name} dari daftar mata pelajaran? Tindakan ini tidak dapat dibatalkan.`,
      confirmLabel: 'Hapus Mapel',
      onConfirm: async () => {
        try {
          const batch = writeBatch(db);
          if (subject.id) {
            batch.delete(doc(db, 'subjects', subject.id));
            await batch.commit();
            setSubjects((prev) => prev.filter((s) => s.id !== subject.id));
          } else {
            // Built-in default mapel deleted before first customization:
            // materialize all remaining default subjects into Firestore so the deleted one stays gone.
            const remaining: SubjectRecord[] = SUBJECT_OPTIONS.filter(
              (opt) => opt.toLowerCase() !== subject.name.toLowerCase(),
            ).map((opt) => ({
              id: `sbj_def_${sanitizeIdSegment(opt)}`,
              name: opt,
              code: '',
              createdBy: user.uid,
            }));
            remaining.forEach((entry) => {
              batch.set(doc(db, 'subjects', entry.id), {
                name: entry.name,
                code: entry.code,
                createdBy: user.uid,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
            });
            await batch.commit();
            setSubjects(remaining);
          }
          showToast('success', `Mapel ${subject.name} berhasil dihapus.`);
        } catch (err) {
          try {
            handleFirestoreError(
              err,
              subject.id ? OperationType.DELETE : OperationType.WRITE,
              subject.id ? `subjects/${subject.id}` : 'subjects',
            );
          } catch (wrapped) {
            showToast('error', parseFriendlyError(wrapped));
          }
        }
      },
    });
  };

  const handleDeleteSubjectsBulk = async (items: SubjectRecord[]) => {
    if (!user || items.length === 0) return;
    const blocked: string[] = [];
    const deletable: SubjectRecord[] = [];
    items.forEach((subj) => {
      const usedGrades = grades.filter((g) => g.subject === subj.name).length;
      const usedJournals = journals.filter((j) => j.subject === subj.name).length;
      if (usedGrades > 0 || usedJournals > 0) {
        blocked.push(`${subj.name} (${usedGrades} nilai · ${usedJournals} jurnal)`);
      } else {
        deletable.push(subj);
      }
    });

    if (deletable.length === 0) {
      showToast(
        'error',
        `Tidak ada mapel yang dapat dihapus karena masih digunakan: ${blocked.slice(0, 3).join(', ')}.`,
      );
      return;
    }

    const totalCurrent = subjects.length > 0 ? subjects.length : SUBJECT_OPTIONS.length;
    if (totalCurrent - deletable.length < 1) {
      showToast('error', 'Minimal harus tersisa 1 mata pelajaran aktif di dalam sistem.');
      return;
    }

    const namePreview =
      deletable.length <= 4
        ? deletable.map((d) => d.name).join(', ')
        : `${deletable
            .slice(0, 3)
            .map((d) => d.name)
            .join(', ')} dan ${deletable.length - 3} lainnya`;

    setConfirmDialog({
      title: `Hapus ${deletable.length} Mata Pelajaran`,
      description: `Hapus mapel ${namePreview}?${
        blocked.length > 0
          ? ` (${blocked.length} mapel yang masih dipakai tidak akan dihapus.)`
          : ' Tindakan ini tidak dapat dibatalkan.'
      }`,
      confirmLabel: `Hapus ${deletable.length} Mapel`,
      onConfirm: async () => {
        try {
          const batch = writeBatch(db);
          if (subjects.length > 0) {
            const deleteNames = new Set(deletable.map((d) => d.name.toLowerCase()));
            const toDeleteDocs = subjects.filter((s) => deleteNames.has(s.name.toLowerCase()));
            toDeleteDocs.forEach((docItem) => {
              batch.delete(doc(db, 'subjects', docItem.id));
            });
            await batch.commit();
            setSubjects((prev) => prev.filter((s) => !deleteNames.has(s.name.toLowerCase())));
          } else {
            const deleteNames = new Set(deletable.map((d) => d.name.toLowerCase()));
            const remaining: SubjectRecord[] = SUBJECT_OPTIONS.filter(
              (opt) => !deleteNames.has(opt.toLowerCase()),
            ).map((opt) => ({
              id: `sbj_def_${sanitizeIdSegment(opt)}`,
              name: opt,
              code: '',
              createdBy: user.uid,
            }));
            remaining.forEach((entry) => {
              batch.set(doc(db, 'subjects', entry.id), {
                name: entry.name,
                code: entry.code,
                createdBy: user.uid,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
            });
            await batch.commit();
            setSubjects(remaining);
          }
          showToast('success', `${deletable.length} mata pelajaran berhasil dihapus.`);
        } catch (err) {
          try {
            handleFirestoreError(err, OperationType.WRITE, 'subjects');
          } catch (wrapped) {
            showToast('error', parseFriendlyError(wrapped));
          }
        }
      },
    });
  };

  const handleSaveGrade = async (payload: {
    id?: string;
    studentId: string;
    subject: string;
    semester: Semester;
    academicYear: string;
    tugas: number;
    ulanganHarian: number;
    mid: number;
    asesmen: number;
  }) => {
    if (!user) return;
    const student = students.find((s) => s.id === payload.studentId);
    if (!student) {
      showToast('error', 'Data siswa tidak ditemukan.');
      return;
    }

    const docId =
      payload.id ||
      buildGradeDocId(student.id, payload.subject, payload.semester, payload.academicYear);
    const existing = grades.find((g) => g.id === docId);

    const tugas = clampScore(payload.tugas);
    const ulanganHarian = clampScore(payload.ulanganHarian);
    const mid = clampScore(payload.mid);
    const asesmen = clampScore(payload.asesmen);
    const jumlah = computeJumlah(tugas, ulanganHarian, mid, asesmen);
    const rataRata = computeRataRata(tugas, ulanganHarian, mid, asesmen, settings);

    try {
      if (existing) {
        await updateDoc(doc(db, 'grades', docId), {
          studentName: student.name,
          studentNis: student.nis,
          className: student.className,
          subject: payload.subject,
          semester: payload.semester,
          academicYear: payload.academicYear,
          tugas,
          ulanganHarian,
          mid,
          asesmen,
          jumlah,
          rataRata,
          updatedBy: user.uid,
          updatedAt: serverTimestamp(),
        });
        setGrades((prev) =>
          prev.map((g) =>
            g.id === docId
              ? {
                  ...g,
                  studentName: student.name,
                  studentNis: student.nis,
                  className: student.className,
                  subject: payload.subject,
                  semester: payload.semester,
                  academicYear: payload.academicYear,
                  tugas,
                  ulanganHarian,
                  mid,
                  asesmen,
                  jumlah,
                  rataRata,
                  updatedBy: user.uid,
                }
              : g,
          ),
        );
      } else {
        await setDoc(doc(db, 'grades', docId), {
          studentId: student.id,
          studentName: student.name,
          studentNis: student.nis,
          className: student.className,
          subject: payload.subject,
          semester: payload.semester,
          academicYear: payload.academicYear,
          tugas,
          ulanganHarian,
          mid,
          asesmen,
          jumlah,
          rataRata,
          createdBy: user.uid,
          updatedBy: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setGrades((prev) => [
          ...prev,
          {
            id: docId,
            studentId: student.id,
            studentName: student.name,
            studentNis: student.nis,
            className: student.className,
            subject: payload.subject,
            semester: payload.semester,
            academicYear: payload.academicYear,
            tugas,
            ulanganHarian,
            mid,
            asesmen,
            jumlah,
            rataRata,
            createdBy: user.uid,
            updatedBy: user.uid,
          },
        ]);
      }
      showToast('success', `Nilai ${student.name} (${payload.subject}) tersimpan.`);
    } catch (err) {
      try {
        handleFirestoreError(
          err,
          existing ? OperationType.UPDATE : OperationType.CREATE,
          `grades/${docId}`,
        );
      } catch (wrapped) {
        const msg = parseFriendlyError(wrapped);
        showToast('error', msg);
        throw new Error(msg);
      }
    }
  };

  const handleBatchSaveGrades = async (
    items: {
      id: string;
      studentId: string;
      subject: string;
      semester: Semester;
      academicYear: string;
      tugas: number;
      ulanganHarian: number;
      mid: number;
      asesmen: number;
    }[],
  ) => {
    if (!user || items.length === 0) return;
    const batch = writeBatch(db);
    const updatedMap = new Map<string, Partial<GradeRecord>>();
    const createdList: GradeRecord[] = [];

    items.forEach((item) => {
      const student = students.find((s) => s.id === item.studentId);
      if (!student) return;
      const existing = grades.find((g) => g.id === item.id);
      const tugas = clampScore(item.tugas);
      const ulanganHarian = clampScore(item.ulanganHarian);
      const mid = clampScore(item.mid);
      const asesmen = clampScore(item.asesmen);
      const jumlah = computeJumlah(tugas, ulanganHarian, mid, asesmen);
      const rataRata = computeRataRata(tugas, ulanganHarian, mid, asesmen, settings);

      if (existing) {
        batch.update(doc(db, 'grades', item.id), {
          studentName: student.name,
          studentNis: student.nis,
          className: student.className,
          subject: item.subject,
          semester: item.semester,
          academicYear: item.academicYear,
          tugas,
          ulanganHarian,
          mid,
          asesmen,
          jumlah,
          rataRata,
          updatedBy: user.uid,
          updatedAt: serverTimestamp(),
        });

        updatedMap.set(item.id, {
          studentName: student.name,
          studentNis: student.nis,
          className: student.className,
          subject: item.subject,
          semester: item.semester,
          academicYear: item.academicYear,
          tugas,
          ulanganHarian,
          mid,
          asesmen,
          jumlah,
          rataRata,
          updatedBy: user.uid,
        });
      } else {
        batch.set(doc(db, 'grades', item.id), {
          studentId: student.id,
          studentName: student.name,
          studentNis: student.nis,
          className: student.className,
          subject: item.subject,
          semester: item.semester,
          academicYear: item.academicYear,
          tugas,
          ulanganHarian,
          mid,
          asesmen,
          jumlah,
          rataRata,
          createdBy: user.uid,
          updatedBy: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        createdList.push({
          id: item.id,
          studentId: student.id,
          studentName: student.name,
          studentNis: student.nis,
          className: student.className,
          subject: item.subject,
          semester: item.semester,
          academicYear: item.academicYear,
          tugas,
          ulanganHarian,
          mid,
          asesmen,
          jumlah,
          rataRata,
          createdBy: user.uid,
          updatedBy: user.uid,
        });
      }
    });

    try {
      await batch.commit();
      setGrades((prev) => [
        ...prev.map((g) => (updatedMap.has(g.id) ? { ...g, ...updatedMap.get(g.id) } : g)),
        ...createdList,
      ]);
      showToast('success', `${items.length} baris nilai berhasil disimpan.`);
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.WRITE, 'grades');
      } catch (wrapped) {
        showToast('error', parseFriendlyError(wrapped));
      }
    }
  };

  const handleDeleteGrade = async (grade: GradeRecord) => {
    setConfirmDialog({
      title: 'Hapus Catatan Nilai',
      description: `Hapus nilai ${grade.subject} milik ${grade.studentName}? Tindakan ini tidak dapat dibatalkan.`,
      confirmLabel: 'Hapus Nilai',
      onConfirm: async () => {
        try {
          const batch = writeBatch(db);
          batch.delete(doc(db, 'grades', grade.id));
          await batch.commit();
          setGrades((prev) => prev.filter((g) => g.id !== grade.id));
          showToast('success', `Nilai ${grade.studentName} berhasil dihapus.`);
        } catch (err) {
          try {
            handleFirestoreError(err, OperationType.DELETE, `grades/${grade.id}`);
          } catch (wrapped) {
            showToast('error', parseFriendlyError(wrapped));
          }
        }
      },
    });
  };

  const handleSeedSampleData = async () => {
    if (!user) return;
    if (students.length > 0) {
      showToast('error', 'Data siswa sudah ada. Hapus data terlebih dahulu jika ingin memuat contoh.');
      return;
    }
    setSeeding(true);

    // Explicitly bounded to 10 documents total (5 students + 5 grades) in one atomic batch
    const sampleRows = [
      {
        id: 'std_contoh_01',
        nis: '2026001',
        name: 'Nadya Putri Maharani',
        className: 'X-1',
        gender: 'P' as Gender,
        tugas: 92,
        ulanganHarian: 88,
        mid: 90,
        asesmen: 94,
      },
      {
        id: 'std_contoh_02',
        nis: '2026002',
        name: 'Rafi Akbar Pratama',
        className: 'X-2',
        gender: 'L' as Gender,
        tugas: 84,
        ulanganHarian: 80,
        mid: 78,
        asesmen: 85,
      },
      {
        id: 'std_contoh_03',
        nis: '2026003',
        name: 'Salsa Aulia Rahma',
        className: 'XI-1',
        gender: 'P' as Gender,
        tugas: 78,
        ulanganHarian: 74,
        mid: 76,
        asesmen: 80,
      },
      {
        id: 'std_contoh_04',
        nis: '2026004',
        name: 'Dimas Arya Wijaya',
        className: 'XI-2',
        gender: 'L' as Gender,
        tugas: 68,
        ulanganHarian: 65,
        mid: 70,
        asesmen: 72,
      },
      {
        id: 'std_contoh_05',
        nis: '2026005',
        name: 'Kirana Dewi Lestari',
        className: 'XII',
        gender: 'P' as Gender,
        tugas: 95,
        ulanganHarian: 91,
        mid: 88,
        asesmen: 93,
      },
    ];

    const batch = writeBatch(db);
    const createdStudents: StudentRecord[] = [];
    const createdGrades: GradeRecord[] = [];
    const sampleSubject = 'Matematika';

    sampleRows.forEach((row) => {
      batch.set(doc(db, 'students', row.id), {
        nis: row.nis,
        name: row.name,
        className: row.className,
        gender: row.gender,
        createdBy: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      createdStudents.push({
        id: row.id,
        nis: row.nis,
        name: row.name,
        className: row.className,
        gender: row.gender,
        createdBy: user.uid,
      });

      const gradeId = buildGradeDocId(
        row.id,
        sampleSubject,
        settings.semester,
        settings.academicYear,
      );
      const jumlah = computeJumlah(row.tugas, row.ulanganHarian, row.mid, row.asesmen);
      const rataRata = computeRataRata(
        row.tugas,
        row.ulanganHarian,
        row.mid,
        row.asesmen,
        settings,
      );

      batch.set(doc(db, 'grades', gradeId), {
        studentId: row.id,
        studentName: row.name,
        studentNis: row.nis,
        className: row.className,
        subject: sampleSubject,
        semester: settings.semester,
        academicYear: settings.academicYear,
        tugas: row.tugas,
        ulanganHarian: row.ulanganHarian,
        mid: row.mid,
        asesmen: row.asesmen,
        jumlah,
        rataRata,
        createdBy: user.uid,
        updatedBy: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      createdGrades.push({
        id: gradeId,
        studentId: row.id,
        studentName: row.name,
        studentNis: row.nis,
        className: row.className,
        subject: sampleSubject,
        semester: settings.semester,
        academicYear: settings.academicYear,
        tugas: row.tugas,
        ulanganHarian: row.ulanganHarian,
        mid: row.mid,
        asesmen: row.asesmen,
        jumlah,
        rataRata,
        createdBy: user.uid,
        updatedBy: user.uid,
      });
    });

    try {
      await batch.commit();
      setStudents(createdStudents);
      setGrades(createdGrades);
      showToast('success', '5 data siswa dan nilai contoh berhasil dimuat.');
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.WRITE, 'students');
      } catch (wrapped) {
        showToast('error', parseFriendlyError(wrapped));
      }
    } finally {
      setSeeding(false);
    }
  };

  const handleApproveRequest = async (req: TeacherRequestRecord) => {
    if (!user) return;
    const batch = writeBatch(db);
    batch.set(doc(db, 'teachers', req.userId), {
      userId: req.userId,
      fullName: req.fullName,
      nip: req.nip,
      subject: req.subject,
      className: req.className,
      status: 'active',
      approvedBy: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'teacherRequests', req.id), {
      status: 'approved',
      updatedAt: serverTimestamp(),
    });

    try {
      await batch.commit();
      setTeacherRequests((prev) =>
        prev.map((r) => (r.id === req.id ? { ...r, status: 'approved' } : r)),
      );
      setTeachers((prev) => [
        ...prev.filter((t) => t.id !== req.userId),
        {
          id: req.userId,
          userId: req.userId,
          fullName: req.fullName,
          nip: req.nip,
          subject: req.subject,
          className: req.className,
          status: 'active',
          approvedBy: user.uid,
        },
      ]);
      showToast('success', `${req.fullName} telah disetujui sebagai Guru aktif.`);
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.WRITE, `teachers/${req.userId}`);
      } catch (wrapped) {
        showToast('error', parseFriendlyError(wrapped));
      }
    }
  };

  const handleApproveRequestAsAdmin = async (req: TeacherRequestRecord) => {
    if (!user) return;
    const batch = writeBatch(db);
    batch.set(doc(db, 'admins', req.userId), {
      userId: req.userId,
      fullName: req.fullName,
      nip: req.nip,
      status: 'active',
      grantedBy: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'teacherRequests', req.id), {
      status: 'approved',
      updatedAt: serverTimestamp(),
    });

    try {
      await batch.commit();
      setTeacherRequests((prev) =>
        prev.map((r) => (r.id === req.id ? { ...r, status: 'approved' } : r)),
      );
      setAdmins((prev) => [
        ...prev.filter((a) => a.id !== req.userId),
        {
          id: req.userId,
          userId: req.userId,
          fullName: req.fullName,
          nip: req.nip,
          status: 'active',
          grantedBy: user.uid,
        },
      ]);
      showToast('success', `${req.fullName} telah disetujui sebagai Administrator aktif.`);
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.WRITE, `admins/${req.userId}`);
      } catch (wrapped) {
        showToast('error', parseFriendlyError(wrapped));
      }
    }
  };

  const handleRejectRequest = async (req: TeacherRequestRecord) => {
    try {
      await updateDoc(doc(db, 'teacherRequests', req.id), {
        status: 'rejected',
        updatedAt: serverTimestamp(),
      });
      setTeacherRequests((prev) =>
        prev.map((r) => (r.id === req.id ? { ...r, status: 'rejected' } : r)),
      );
      showToast('success', `Pengajuan ${req.fullName} telah ditolak.`);
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.UPDATE, `teacherRequests/${req.id}`);
      } catch (wrapped) {
        showToast('error', parseFriendlyError(wrapped));
      }
    }
  };

  const handleSaveTeacherAccount = async (payload: {
    teacherId?: string;
    inviteId?: string;
    authMode?: 'nip' | 'google';
    email?: string;
    password?: string;
    fullName: string;
    nip: string;
    subject: string;
    className: string;
    status: 'active' | 'inactive' | 'pending';
  }) => {
    if (!user) return;
    const batch = writeBatch(db);

    if (!payload.teacherId && !payload.inviteId && payload.authMode === 'nip') {
      if (!isValidNipIdentifier(payload.nip)) {
        throw new Error('Format NIP / NIY tidak valid (3–30 karakter huruf, angka, titik, atau tanda hubung).');
      }
      if (!payload.password || payload.password.length < 6) {
        throw new Error('Kata sandi minimal 6 karakter.');
      }
      let newUid = '';
      try {
        newUid = await createNipAuthAccountAsAdmin(payload.nip, payload.password);
      } catch (authErr) {
        const msg = parseFriendlyError(authErr);
        showToast('error', msg);
        throw new Error(msg);
      }
      const cleanNip = payload.nip.trim();
      try {
        await setDoc(doc(db, 'teachers', newUid), {
          userId: newUid,
          fullName: payload.fullName,
          nip: cleanNip,
          subject: payload.subject,
          className: payload.className,
          status: 'active',
          approvedBy: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setTeachers((prev) => [
          ...prev.filter((t) => t.id !== newUid),
          {
            id: newUid,
            userId: newUid,
            fullName: payload.fullName,
            nip: cleanNip,
            subject: payload.subject,
            className: payload.className,
            status: 'active',
            approvedBy: user.uid,
          },
        ]);
        showToast('success', `Akun guru ${payload.fullName} berhasil dibuat dan siap digunakan untuk login.`);
        return;
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.WRITE, `teachers/${newUid}`);
        } catch (wrapped) {
          const msg = parseFriendlyError(wrapped);
          showToast('error', msg);
          throw new Error(msg);
        }
      }
    }

    try {
      if (payload.teacherId) {
        const teacherStatus: 'active' | 'inactive' =
          payload.status === 'inactive' ? 'inactive' : 'active';
        batch.update(doc(db, 'teachers', payload.teacherId), {
          fullName: payload.fullName,
          nip: payload.nip,
          subject: payload.subject,
          className: payload.className,
          status: teacherStatus,
          approvedBy: user.uid,
          updatedAt: serverTimestamp(),
        });
        if (payload.inviteId) {
          batch.update(doc(db, 'teacherInvites', payload.inviteId), {
            fullName: payload.fullName,
            nip: payload.nip,
            subject: payload.subject,
            className: payload.className,
            status: 'claimed',
            claimedUid: payload.teacherId,
            updatedAt: serverTimestamp(),
          });
        }
        await batch.commit();
        setTeachers((prev) =>
          prev.map((t) =>
            t.id === payload.teacherId
              ? {
                  ...t,
                  fullName: payload.fullName,
                  nip: payload.nip,
                  subject: payload.subject,
                  className: payload.className,
                  status: teacherStatus,
                  approvedBy: user.uid,
                }
              : t,
          ),
        );
        if (payload.inviteId) {
          setTeacherInvites((prev) =>
            prev.map((inv) =>
              inv.id === payload.inviteId
                ? {
                    ...inv,
                    fullName: payload.fullName,
                    nip: payload.nip,
                    subject: payload.subject,
                    className: payload.className,
                  }
                : inv,
            ),
          );
        }
        showToast('success', `Akun guru ${payload.fullName} berhasil diperbarui.`);
      } else if (payload.inviteId) {
        const invStatus: 'pending' | 'inactive' =
          payload.status === 'inactive' ? 'inactive' : 'pending';
        batch.update(doc(db, 'teacherInvites', payload.inviteId), {
          fullName: payload.fullName,
          nip: payload.nip,
          subject: payload.subject,
          className: payload.className,
          status: invStatus,
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
        setTeacherInvites((prev) =>
          prev.map((inv) =>
            inv.id === payload.inviteId
              ? {
                  ...inv,
                  fullName: payload.fullName,
                  nip: payload.nip,
                  subject: payload.subject,
                  className: payload.className,
                  status: invStatus,
                }
              : inv,
          ),
        );
        showToast('success', `Akun guru ${payload.fullName} berhasil diperbarui.`);
      } else if (payload.email) {
        const cleanEmail = payload.email.trim().toLowerCase();
        const emailKey = toEmailKey(cleanEmail);
        const existsInvite = teacherInvites.some((inv) => inv.email.toLowerCase() === cleanEmail);
        if (existsInvite) {
          throw new Error(`Email ${cleanEmail} sudah terdaftar di daftar akun guru.`);
        }
        batch.set(doc(db, 'teacherInvites', emailKey), {
          email: cleanEmail,
          fullName: payload.fullName,
          nip: payload.nip,
          subject: payload.subject,
          className: payload.className,
          status: 'pending',
          claimedUid: '',
          createdBy: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
        setTeacherInvites((prev) => [
          ...prev,
          {
            id: emailKey,
            email: cleanEmail,
            fullName: payload.fullName,
            nip: payload.nip,
            subject: payload.subject,
            className: payload.className,
            status: 'pending',
            claimedUid: '',
            createdBy: user.uid,
          },
        ]);
        showToast('success', `Akun guru ${payload.fullName} berhasil ditambahkan.`);
      }
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.WRITE, 'teachers');
      } catch (wrapped) {
        const msg = parseFriendlyError(wrapped);
        showToast('error', msg);
        throw new Error(msg);
      }
    }
  };

  const handleDeleteTeacherAccount = async (payload: {
    teacher?: TeacherProfile;
    invite?: TeacherInviteRecord;
  }) => {
    const label = payload.teacher?.fullName || payload.invite?.fullName || 'akun guru';
    setConfirmDialog({
      title: 'Hapus Akun Guru',
      description: `Hapus akun guru ${label}? Akun tersebut tidak akan bisa lagi mengakses BukuNilai.`,
      confirmLabel: 'Hapus Akun',
      onConfirm: async () => {
        const batch = writeBatch(db);
        if (payload.teacher) batch.delete(doc(db, 'teachers', payload.teacher.id));
        if (payload.invite) batch.delete(doc(db, 'teacherInvites', payload.invite.id));
        try {
          await batch.commit();
          if (payload.teacher) setTeachers((prev) => prev.filter((t) => t.id !== payload.teacher!.id));
          if (payload.invite)
            setTeacherInvites((prev) => prev.filter((inv) => inv.id !== payload.invite!.id));
          showToast('success', `Akun guru ${label} berhasil dihapus.`);
        } catch (err) {
          try {
            handleFirestoreError(err, OperationType.DELETE, 'teachers');
          } catch (wrapped) {
            showToast('error', parseFriendlyError(wrapped));
          }
        }
      },
    });
  };

  const handleSaveAdminAccount = async (payload: {
    adminId?: string;
    inviteId?: string;
    authMode?: 'nip' | 'google';
    email?: string;
    password?: string;
    fullName: string;
    nip: string;
    status: 'active' | 'inactive' | 'pending';
  }) => {
    if (!user) return;
    const batch = writeBatch(db);

    if (!payload.adminId && !payload.inviteId && payload.authMode === 'nip') {
      if (!isValidNipIdentifier(payload.nip)) {
        throw new Error('Format NIP / NIY tidak valid (3–30 karakter huruf, angka, titik, atau tanda hubung).');
      }
      if (!payload.password || payload.password.length < 6) {
        throw new Error('Kata sandi minimal 6 karakter.');
      }
      let newUid = '';
      try {
        newUid = await createNipAuthAccountAsAdmin(payload.nip, payload.password);
      } catch (authErr) {
        const msg = parseFriendlyError(authErr);
        showToast('error', msg);
        throw new Error(msg);
      }
      const cleanNip = payload.nip.trim();
      try {
        await setDoc(doc(db, 'admins', newUid), {
          userId: newUid,
          fullName: payload.fullName,
          nip: cleanNip,
          status: 'active',
          grantedBy: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setAdmins((prev) => [
          ...prev.filter((a) => a.id !== newUid),
          {
            id: newUid,
            userId: newUid,
            fullName: payload.fullName,
            nip: cleanNip,
            status: 'active',
            grantedBy: user.uid,
          },
        ]);
        showToast('success', `Akun admin ${payload.fullName} berhasil dibuat dan siap digunakan untuk login.`);
        return;
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.WRITE, `admins/${newUid}`);
        } catch (wrapped) {
          const msg = parseFriendlyError(wrapped);
          showToast('error', msg);
          throw new Error(msg);
        }
      }
    }

    try {
      if (payload.adminId) {
        const adminStatus: 'active' | 'inactive' =
          payload.adminId === user.uid
            ? 'active'
            : payload.status === 'inactive'
              ? 'inactive'
              : 'active';
        batch.update(doc(db, 'admins', payload.adminId), {
          fullName: payload.fullName,
          nip: payload.nip,
          status: adminStatus,
          updatedAt: serverTimestamp(),
        });
        if (payload.inviteId) {
          batch.update(doc(db, 'adminInvites', payload.inviteId), {
            fullName: payload.fullName,
            nip: payload.nip,
            status: 'claimed',
            claimedUid: payload.adminId,
            updatedAt: serverTimestamp(),
          });
        }
        await batch.commit();
        setAdmins((prev) =>
          prev.map((a) =>
            a.id === payload.adminId
              ? { ...a, fullName: payload.fullName, nip: payload.nip, status: adminStatus }
              : a,
          ),
        );
        if (payload.inviteId) {
          setAdminInvites((prev) =>
            prev.map((inv) =>
              inv.id === payload.inviteId
                ? { ...inv, fullName: payload.fullName, nip: payload.nip }
                : inv,
            ),
          );
        }
        showToast('success', `Akun admin ${payload.fullName} berhasil diperbarui.`);
      } else if (payload.inviteId) {
        const invStatus: 'pending' | 'inactive' =
          payload.status === 'inactive' ? 'inactive' : 'pending';
        batch.update(doc(db, 'adminInvites', payload.inviteId), {
          fullName: payload.fullName,
          nip: payload.nip,
          status: invStatus,
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
        setAdminInvites((prev) =>
          prev.map((inv) =>
            inv.id === payload.inviteId
              ? { ...inv, fullName: payload.fullName, nip: payload.nip, status: invStatus }
              : inv,
          ),
        );
        showToast('success', `Akun admin ${payload.fullName} berhasil diperbarui.`);
      } else if (payload.email) {
        const cleanEmail = payload.email.trim().toLowerCase();
        const emailKey = toEmailKey(cleanEmail);
        const existsInvite = adminInvites.some((inv) => inv.email.toLowerCase() === cleanEmail);
        if (existsInvite) {
          throw new Error(`Email ${cleanEmail} sudah terdaftar di daftar akun admin.`);
        }
        batch.set(doc(db, 'adminInvites', emailKey), {
          email: cleanEmail,
          fullName: payload.fullName,
          nip: payload.nip,
          status: 'pending',
          claimedUid: '',
          createdBy: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
        setAdminInvites((prev) => [
          ...prev,
          {
            id: emailKey,
            email: cleanEmail,
            fullName: payload.fullName,
            nip: payload.nip,
            status: 'pending',
            claimedUid: '',
            createdBy: user.uid,
          },
        ]);
        showToast('success', `Akun admin ${payload.fullName} berhasil ditambahkan.`);
      }
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.WRITE, 'admins');
      } catch (wrapped) {
        const msg = parseFriendlyError(wrapped);
        showToast('error', msg);
        throw new Error(msg);
      }
    }
  };

  const handleDeleteAdminAccount = async (payload: {
    admin?: AdminProfile;
    invite?: AdminInviteRecord;
  }) => {
    const label = payload.admin?.fullName || payload.invite?.fullName || 'akun admin';
    setConfirmDialog({
      title: 'Hapus Akun Admin',
      description: `Hapus hak akses admin untuk ${label}? Tindakan ini tidak dapat dibatalkan.`,
      confirmLabel: 'Hapus Admin',
      onConfirm: async () => {
        const batch = writeBatch(db);
        if (payload.admin) batch.delete(doc(db, 'admins', payload.admin.id));
        if (payload.invite) batch.delete(doc(db, 'adminInvites', payload.invite.id));
        try {
          await batch.commit();
          if (payload.admin) setAdmins((prev) => prev.filter((a) => a.id !== payload.admin!.id));
          if (payload.invite)
            setAdminInvites((prev) => prev.filter((inv) => inv.id !== payload.invite!.id));
          showToast('success', `Akun admin ${label} berhasil dihapus.`);
        } catch (err) {
          try {
            handleFirestoreError(err, OperationType.DELETE, 'admins');
          } catch (wrapped) {
            showToast('error', parseFriendlyError(wrapped));
          }
        }
      },
    });
  };

  const handleSaveJournal = async (payload: JournalFormPayload) => {
    if (!user) return;
    const targetId = payload.id || `jrn_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const path = `journals/${targetId}`;
    try {
      if (payload.id) {
        const existing = journals.find((j) => j.id === targetId);
        await setDoc(doc(db, 'journals', targetId), {
          date: payload.date,
          className: payload.className,
          subject: payload.subject,
          semester: payload.semester,
          academicYear: payload.academicYear,
          teacherName: payload.teacherName,
          topic: payload.topic,
          activities: payload.activities,
          reflection: payload.reflection,
          followUp: payload.followUp,
          createdBy: existing?.createdBy || user.uid,
          updatedBy: user.uid,
          createdAt: existing?.createdAt || serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setJournals((prev) =>
          prev.map((j) =>
            j.id === targetId
              ? {
                  ...j,
                  date: payload.date,
                  className: payload.className,
                  subject: payload.subject,
                  semester: payload.semester,
                  academicYear: payload.academicYear,
                  teacherName: payload.teacherName,
                  topic: payload.topic,
                  activities: payload.activities,
                  reflection: payload.reflection,
                  followUp: payload.followUp,
                  updatedBy: user.uid,
                }
              : j,
          ),
        );
        showToast('success', 'Jurnal guru berhasil diperbarui.');
      } else {
        await setDoc(doc(db, 'journals', targetId), {
          date: payload.date,
          className: payload.className,
          subject: payload.subject,
          semester: payload.semester,
          academicYear: payload.academicYear,
          teacherName: payload.teacherName,
          topic: payload.topic,
          activities: payload.activities,
          reflection: payload.reflection,
          followUp: payload.followUp,
          createdBy: user.uid,
          updatedBy: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setJournals((prev) => [
          {
            id: targetId,
            date: payload.date,
            className: payload.className,
            subject: payload.subject,
            semester: payload.semester,
            academicYear: payload.academicYear,
            teacherName: payload.teacherName,
            topic: payload.topic,
            activities: payload.activities,
            reflection: payload.reflection,
            followUp: payload.followUp,
            createdBy: user.uid,
            updatedBy: user.uid,
          },
          ...prev,
        ]);
        showToast('success', 'Jurnal guru berhasil ditambahkan.');
      }
    } catch (err) {
      try {
        handleFirestoreError(err, payload.id ? OperationType.UPDATE : OperationType.CREATE, path);
      } catch (wrapped) {
        const msg = parseFriendlyError(wrapped);
        showToast('error', msg);
        throw new Error(msg);
      }
    }
  };

  const handleDeleteJournal = async (journal: TeacherJournalRecord) => {
    setConfirmDialog({
      title: 'Hapus Jurnal Guru',
      description: `Hapus catatan jurnal "${journal.topic}" (${journal.className}, ${journal.date})? Tindakan ini tidak dapat dibatalkan.`,
      confirmLabel: 'Hapus Jurnal',
      onConfirm: async () => {
        try {
          const batch = writeBatch(db);
          batch.delete(doc(db, 'journals', journal.id));
          await batch.commit();
          setJournals((prev) => prev.filter((j) => j.id !== journal.id));
          showToast('success', 'Catatan jurnal berhasil dihapus.');
        } catch (err) {
          try {
            handleFirestoreError(err, OperationType.DELETE, `journals/${journal.id}`);
          } catch (wrapped) {
            showToast('error', parseFriendlyError(wrapped));
          }
        }
      },
    });
  };

  const handleSaveSettings = async (next: Omit<GradingSettings, 'updatedBy' | 'updatedAt'>) => {
    if (!user) return;
    try {
      const weightsChanged =
        next.useWeights !== settings.useWeights ||
        next.weightTugas !== settings.weightTugas ||
        next.weightUH !== settings.weightUH ||
        next.weightMid !== settings.weightMid ||
        next.weightAsesmen !== settings.weightAsesmen;

      const batch = writeBatch(db);
      batch.set(doc(db, 'settings', 'grading'), {
        ...next,
        updatedBy: user.uid,
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'publicConfig', 'branding'), {
        schoolName: next.schoolName,
        academicYear: next.academicYear,
        semester: next.semester,
        schoolLogoUrl: next.schoolLogoUrl,
        footerText: next.footerText,
        loginNipEnabled: next.loginNipEnabled,
        loginAllowSelfRegister: next.loginAllowSelfRegister,
        loginGoogleEnabled: next.loginGoogleEnabled,
        loginIdentifierLabel: next.loginIdentifierLabel,
        loginHelperNote: next.loginHelperNote,
        updatedBy: user.uid,
        updatedAt: serverTimestamp(),
      });

      const recalcMap = new Map<string, number>();
      if (weightsChanged && grades.length > 0) {
        grades.slice(0, 450).forEach((g) => {
          const newRata = computeRataRata(g.tugas, g.ulanganHarian, g.mid, g.asesmen, next);
          if (Math.abs(newRata - g.rataRata) > 0.001) {
            recalcMap.set(g.id, newRata);
            batch.update(doc(db, 'grades', g.id), {
              rataRata: newRata,
              updatedBy: user.uid,
              updatedAt: serverTimestamp(),
            });
          }
        });
      }

      await batch.commit();
      const updatedSettings: GradingSettings = { ...next, updatedBy: user.uid };
      setSettings(updatedSettings);
      setBranding({
        schoolName: next.schoolName,
        academicYear: next.academicYear,
        semester: next.semester,
        schoolLogoUrl: next.schoolLogoUrl,
        footerText: next.footerText,
        loginNipEnabled: next.loginNipEnabled,
        loginAllowSelfRegister: next.loginAllowSelfRegister,
        loginGoogleEnabled: next.loginGoogleEnabled,
        loginIdentifierLabel: next.loginIdentifierLabel,
        loginHelperNote: next.loginHelperNote,
      });
      if (recalcMap.size > 0) {
        setGrades((prev) =>
          prev.map((g) => (recalcMap.has(g.id) ? { ...g, rataRata: recalcMap.get(g.id)!, updatedBy: user.uid } : g)),
        );
      }
      showToast(
        'success',
        recalcMap.size > 0
          ? `Pengaturan disimpan dan ${recalcMap.size} nilai rata-rata diperbarui.`
          : 'Pengaturan sekolah, login NIP/NIY, logo, footer, dan KKM berhasil disimpan.',
      );
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.WRITE, 'settings/grading');
      } catch (wrapped) {
        const msg = parseFriendlyError(wrapped);
        showToast('error', msg);
        throw new Error(msg);
      }
    }
  };

  const handleChangePassword = async (currentPassword: string, newPassword: string) => {
    if (!user || !user.email || !isNipAuthEmail(user.email)) {
      throw new Error('Perubahan kata sandi hanya tersedia untuk akun NIP / NIY.');
    }
    try {
      const credential = EmailAuthProvider.credential(user.email, currentPassword);
      await reauthenticateWithCredential(user, credential);
      await updatePassword(user, newPassword);
      showToast('success', 'Kata sandi NIP / NIY berhasil diperbarui.');
    } catch (err) {
      throw new Error(parseFriendlyError(err));
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F8F9FA] flex items-center justify-center">
        <div className="text-center">
          <BookOpen className="w-7 h-7 text-[#1D4ED8] mx-auto mb-3 animate-pulse" />
          <p className="text-sm text-slate-600">Memuat BukuNilai...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <LoginView
        branding={branding}
        selectedPortal={selectedPortal}
        onSelectPortal={setSelectedPortal}
        onGoogleLogin={handleGoogleLogin}
        onNipLogin={handleNipLogin}
        onNipRegister={handleNipRegister}
        loading={authLoading}
        error={authError}
      />
    );
  }

  if (role === 'unverified') {
    return (
      <div className="min-h-screen bg-[#F8F9FA] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-8 text-center">
          <h1 className="font-display text-lg font-semibold text-slate-900 mb-2">
            Email Belum Terverifikasi
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed mb-6">
            Demi keamanan data nilai siswa, silakan gunakan akun Google dengan email yang telah
            terverifikasi.
          </p>
          <button
            type="button"
            onClick={handleLogout}
            className="px-5 py-2.5 text-sm font-medium text-white bg-[#0F172A] hover:bg-[#1E293B] rounded-lg"
          >
            Kembali ke Login
          </button>
        </div>
      </div>
    );
  }

  if (role === 'pending') {
    return (
      <>
        <PendingTeacherView
          userEmail={user.email || ''}
          userDisplayName={user.displayName || ''}
          existingRequest={teacherRequest}
          onSubmitRequest={handleSubmitTeacherRequest}
          onRefreshStatus={() => resolveUserRole(user)}
          onLogout={handleLogout}
          submitting={submittingRequest}
        />
        {toast && (
          <div
            role="status"
            className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-lg border text-xs font-medium shadow-sm ${
              toast.type === 'success'
                ? 'bg-white border-emerald-200 text-emerald-800'
                : 'bg-white border-red-200 text-red-700'
            }`}
          >
            {toast.text}
          </div>
        )}
      </>
    );
  }

  const isAdmin = role === 'admin';
  const pendingRequestsCount = teacherRequests.filter((r) => r.status === 'pending').length;

  const navItems: { key: TabKey; label: string; icon: React.ReactNode; adminOnly?: boolean }[] = [
    { key: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
    { key: 'grades', label: 'Input Nilai', icon: <ClipboardList className="w-4 h-4" /> },
    { key: 'journals', label: 'Jurnal Guru', icon: <BookText className="w-4 h-4" /> },
    { key: 'attendance', label: 'Presensi', icon: <UserCheck className="w-4 h-4" /> },
    { key: 'reports', label: 'Rekap & Laporan', icon: <BarChart3 className="w-4 h-4" /> },
    { key: 'students', label: 'Data Siswa', icon: <Users className="w-4 h-4" /> },
    { key: 'classes', label: 'Data Kelas', icon: <School className="w-4 h-4" /> },
    {
      key: 'teachers',
      label: 'Kelola Akun',
      icon: <UserCog className="w-4 h-4" />,
      adminOnly: true,
    },
    {
      key: 'settings',
      label: 'Pengaturan',
      icon: <Settings className="w-4 h-4" />,
      adminOnly: true,
    },
  ];

  const visibleNavItems = navItems.filter((item) => !item.adminOnly || isAdmin);
  const currentAdminProfile = isAdmin ? admins.find((a) => a.userId === user.uid) : undefined;
  const nipFallbackLabel = isNipAuthEmail(user.email)
    ? `NIP ${extractNipFromAuthEmail(user.email)}`
    : '';
  const displayName = isAdmin
    ? currentAdminProfile?.fullName || user.displayName || nipFallbackLabel || 'Administrator'
    : teacherProfile?.fullName || user.displayName || nipFallbackLabel || 'Guru Pengajar';
  const roleLabel = isAdmin ? 'Administrator' : 'Guru Pengajar';
  const initials = displayName
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');

  return (
    <div className="min-h-screen bg-[#F8F9FA] flex">
      {/* Mobile sidebar backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/30 lg:hidden no-print"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-40 h-screen w-60 bg-white border-r border-slate-200 flex flex-col justify-between transition-transform duration-200 lg:translate-x-0 no-print ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div>
          <div className="h-16 px-5 border-b border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2.5 text-slate-900 min-w-0">
              <span
                className={`w-8 h-8 rounded-lg flex items-center justify-center overflow-hidden shrink-0 ${
                  settings.schoolLogoUrl && !sidebarLogoError
                    ? 'bg-white border border-slate-200'
                    : 'bg-[#0F172A]'
                }`}
              >
                {settings.schoolLogoUrl && !sidebarLogoError ? (
                  <img
                    src={settings.schoolLogoUrl}
                    alt={`Logo ${settings.schoolName}`}
                    referrerPolicy="no-referrer"
                    onError={() => setSidebarLogoError(true)}
                    className="w-full h-full object-contain p-0.5"
                  />
                ) : (
                  <BookOpen className="w-4 h-4 text-white" />
                )}
              </span>
              <span className="font-display text-sm font-semibold tracking-tight truncate">
                {settings.schoolName || 'BukuNilai'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Tutup menu"
              className="lg:hidden p-1 text-slate-500 hover:text-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <nav className="p-3 space-y-1" aria-label="Menu utama">
            {visibleNavItems.map((item) => {
              const active = activeTab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.key);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#1D4ED8]/10 text-[#1D4ED8]'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    {item.icon}
                    {item.label}
                  </span>
                  {item.key === 'teachers' && pendingRequestsCount > 0 && (
                    <span className="font-mono text-xs tabular-nums text-amber-700 font-semibold">
                      {pendingRequestsCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-slate-200 space-y-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-full bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center text-xs font-semibold shrink-0">
              {initials || 'BN'}
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-slate-900 truncate">{displayName}</div>
              <div className="text-xs text-slate-500 truncate">{roleLabel}</div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            Keluar
          </button>

          {settings.footerText && (
            <p className="text-[10px] text-slate-400 leading-snug text-center line-clamp-2">
              {settings.footerText}
            </p>
          )}
        </div>
      </aside>

      {/* Main viewport */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 sticky top-0 z-20 bg-white/95 backdrop-blur-sm border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Buka menu navigasi"
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-lg"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm truncate">
              <span className="text-slate-400 hidden sm:inline">BukuNilai</span>
              <span className="text-slate-300 hidden sm:inline">/</span>
              <span className="font-display font-semibold text-slate-900 truncate">
                {TAB_LABELS[activeTab]}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => loadWorkspaceData(role)}
              disabled={dataLoading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${dataLoading ? 'animate-spin' : ''}`} />
              Segarkan
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1360px] w-full mx-auto">
          {activeTab === 'dashboard' && (
            <DashboardView
              students={students}
              grades={grades}
              settings={settings}
              pendingRequestsCount={pendingRequestsCount}
              isAdmin={isAdmin}
              loading={dataLoading}
              seeding={seeding}
              onSeedSampleData={handleSeedSampleData}
              onNavigate={(tab) => setActiveTab(tab)}
            />
          )}

          {activeTab === 'grades' && (
            <GradesView
              students={students}
              grades={grades}
              subjects={subjects}
              settings={settings}
              isAdmin={isAdmin}
              onSaveGrade={handleSaveGrade}
              onBatchSaveGrades={handleBatchSaveGrades}
              onDeleteGrade={handleDeleteGrade}
              onSeedSampleData={handleSeedSampleData}
              seeding={seeding}
            />
          )}

          {activeTab === 'journals' && (
            <JournalsView
              journals={journals}
              classes={classes}
              subjects={subjects}
              students={students}
              settings={settings}
              currentUserId={user.uid}
              defaultTeacherName={displayName}
              defaultSubject={teacherProfile?.subject}
              defaultClassName={teacherProfile?.className}
              isAdmin={isAdmin}
              onSaveJournal={handleSaveJournal}
              onDeleteJournal={handleDeleteJournal}
            />
          )}

          {activeTab === 'attendance' && (
            <AttendanceView
              students={students}
              classes={classes}
              attendance={attendance}
              settings={settings}
              defaultClassName={teacherProfile?.className}
              onBatchSaveAttendance={handleBatchSaveAttendance}
            />
          )}

          {activeTab === 'students' && (
            <StudentsView
              students={students}
              classes={classes}
              subjects={subjects}
              grades={grades}
              journals={journals}
              settings={settings}
              isAdmin={isAdmin}
              seeding={seeding}
              onSaveStudent={handleSaveStudent}
              onDeleteStudent={handleDeleteStudent}
              onSaveClass={handleSaveClass}
              onSaveSubject={handleSaveSubject}
              onDeleteSubject={handleDeleteSubject}
              onDeleteSubjectsBulk={handleDeleteSubjectsBulk}
              onSeedSampleData={handleSeedSampleData}
            />
          )}

          {activeTab === 'classes' && (
            <ClassesView
              classes={classes}
              students={students}
              journals={journals}
              onSaveClass={handleSaveClass}
            />
          )}

          {activeTab === 'reports' && (
            <ReportsView
              students={students}
              classes={classes}
              subjects={subjects}
              grades={grades}
              attendance={attendance}
              journals={journals}
              settings={settings}
              defaultTeacherName={displayName}
            />
          )}

          {activeTab === 'teachers' && isAdmin && (
            <TeachersView
              currentUserId={user.uid}
              identifierLabel={settings.loginIdentifierLabel || 'NIP / NIY'}
              classes={classes}
              subjects={subjects}
              teachers={teachers}
              teacherInvites={teacherInvites}
              admins={admins}
              adminInvites={adminInvites}
              requests={teacherRequests}
              onApproveRequest={handleApproveRequest}
              onApproveRequestAsAdmin={handleApproveRequestAsAdmin}
              onRejectRequest={handleRejectRequest}
              onSaveTeacherAccount={handleSaveTeacherAccount}
              onDeleteTeacherAccount={handleDeleteTeacherAccount}
              onSaveAdminAccount={handleSaveAdminAccount}
              onDeleteAdminAccount={handleDeleteAdminAccount}
            />
          )}

          {activeTab === 'settings' && isAdmin && (
            <SettingsView
              settings={settings}
              onSaveSettings={handleSaveSettings}
              isNipAccount={isNipAuthEmail(user.email)}
              currentAccountLabel={
                isNipAuthEmail(user.email)
                  ? `${settings.loginIdentifierLabel || 'NIP / NIY'} ${extractNipFromAuthEmail(user.email)}`
                  : user.email || displayName
              }
              onChangePassword={handleChangePassword}
            />
          )}
        </main>
      </div>

      {/* Confirmation dialog (avoids window.confirm inside iframe) */}
      {confirmDialog && (
        <div
          className="fixed inset-0 z-[60] bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4 no-print"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-sm p-6">
            <h2 className="font-display text-base font-semibold text-slate-900 mb-2">
              {confirmDialog.title}
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed mb-6">
              {confirmDialog.description}
            </p>
            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={confirmBusy}
                onClick={() => setConfirmDialog(null)}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={confirmBusy}
                onClick={async () => {
                  setConfirmBusy(true);
                  try {
                    await confirmDialog.onConfirm();
                  } finally {
                    setConfirmBusy(false);
                    setConfirmDialog(null);
                  }
                }}
                className="px-4 py-2 text-xs font-medium text-white bg-red-600 hover:bg-red-700 disabled:opacity-60 rounded-lg"
              >
                {confirmBusy ? 'Memproses...' : confirmDialog.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast feedback */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-[70] max-w-sm px-4 py-3 rounded-lg border text-xs font-medium shadow-sm flex items-center gap-3 no-print ${
            toast.type === 'success'
              ? 'bg-white border-emerald-200 text-emerald-800'
              : 'bg-white border-red-200 text-red-700'
          }`}
        >
          <span className="leading-relaxed">{toast.text}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Tutup notifikasi"
            className="text-slate-400 hover:text-slate-700 shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MainApp />
    </ErrorBoundary>
  );
}
