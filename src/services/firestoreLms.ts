import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  ADMIN_BOOTSTRAP_EMAIL,
  OperationType,
  auth,
  clampText,
  db,
  handleFirestoreError,
  isValidHttpsUrl,
  sanitizeFirestoreId,
} from '../firebase';

export type CloudRole = 'Siswa' | 'Guru' | 'Wali Kelas' | 'Kepala Sekolah' | 'Admin';
export type SchoolMajor = 'TKJ' | 'TKR' | 'TITL' | 'APHPi' | 'UMUM';

export interface CloudUserProfile {
  uid: string;
  displayName: string;
  role: CloudRole;
  className: string;
  major: SchoolMajor;
  email?: string;
}

export interface CloudClassRecord {
  id: string;
  title: string;
  teacherName: string;
  teacherId: string;
  className: string;
  major: SchoolMajor;
  joinCode: string;
  modulesCount: number;
  studentsCount: number;
  progress: number;
  description: string;
}

export interface CloudMaterialRecord {
  id: string;
  courseId: string;
  name: string;
  fileType: string;
  sizeLabel: string;
  driveUrl?: string;
  uploadedBy: string;
  authorId: string;
  dateLabel: string;
}

export interface CloudPostRecord {
  id: string;
  courseId: string;
  channel: string;
  postKind: 'discussion' | 'announcement';
  announcementTitle?: string;
  authorName: string;
  authorRole: string;
  authorId: string;
  content: string;
  attachmentName?: string;
  driveUrl?: string;
  likesCount: number;
}

export interface CloudTaskRecord {
  id: string;
  title: string;
  courseName: string;
  taskType: 'quiz' | 'assignment';
  dueLabel: string;
  pointsLabel: string;
  status: 'Draf' | 'Terbit';
  instructions?: string;
  attachmentName?: string;
  driveUrl?: string;
  authorId: string;
}

export interface CloudGradeRecord {
  id: string;
  studentUid: string;
  studentName: string;
  nisn: string;
  courseName: string;
  quizTitle: string;
  tugasScore: number;
  kuisScore: number;
  praktikScore: number;
  avgScore: number;
  statusLulus: 'TUNTAS' | 'REMIDI';
}

export interface CloudPklJournalRecord {
  id: string;
  studentUid: string;
  studentName: string;
  nisn: string;
  className: string;
  companyName: string;
  date: string;
  dayNumber: string;
  timeIn: string;
  timeOut: string;
  division: string;
  attendance: 'Hadir' | 'Izin' | 'Sakit';
  activities: string;
  tools?: string;
  competency?: string;
  notes?: string;
  driveUrl?: string;
  status: 'Tercatat' | 'Terverifikasi Pembimbing';
}

export interface CloudReflectionJournalRecord {
  id: string;
  studentUid: string;
  studentName: string;
  className: string;
  date: string;
  subject: string;
  contextType: 'Pembelajaran Kelas' | 'Kegiatan PKL';
  methodId: 'segitiga' | 'kulkas' | '4f' | 'what_so_now' | 'deal';
  answers: Record<string, string>;
}

const VALID_ROLES: CloudRole[] = ['Siswa', 'Guru', 'Wali Kelas', 'Kepala Sekolah', 'Admin'];
const VALID_MAJORS: SchoolMajor[] = ['TKJ', 'TKR', 'TITL', 'APHPi', 'UMUM'];

export function normalizeMajor(raw: string | undefined): SchoolMajor {
  const upper = String(raw || '').toUpperCase();
  if (upper.includes('TKR')) return 'TKR';
  if (upper.includes('TITL')) return 'TITL';
  if (upper.includes('APHP')) return 'APHPi';
  if (upper.includes('TKJ')) return 'TKJ';
  return 'UMUM';
}

async function getBearerHeaders(): Promise<Record<string, string>> {
  const token = await auth.currentUser?.getIdToken();
  return token
    ? {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      }
    : {
        'Content-Type': 'application/json',
      };
}

// ===========================================================================
// REST API CLIENT (/api/*)
// ===========================================================================
export interface ApiHealthResponse {
  status: string;
  school: string;
  database: string;
  databaseId: string;
  capacityLabel: string;
  apiReady: boolean;
  timestamp: string;
}

export async function fetchApiHealth(): Promise<ApiHealthResponse | null> {
  try {
    const res = await fetch('/api/health');
    if (!res.ok) return null;
    return (await res.json()) as ApiHealthResponse;
  } catch {
    return null;
  }
}

export interface DriveLinkValidationResult {
  valid: boolean;
  fileId?: string;
  previewUrl?: string;
  downloadUrl?: string;
  normalizedType?: string;
  error?: string;
}

export async function validateDriveLinkViaApi(url: string): Promise<DriveLinkValidationResult> {
  try {
    const headers = await getBearerHeaders();
    const res = await fetch('/api/drive/validate-link', {
      method: 'POST',
      headers,
      body: JSON.stringify({ url }),
    });
    const data = (await res.json()) as DriveLinkValidationResult;
    if (!res.ok) {
      return { valid: false, error: data.error || 'Tautan Google Drive tidak valid.' };
    }
    return data;
  } catch {
    return { valid: false, error: 'Gagal menghubungi API validasi tautan Drive.' };
  }
}

export async function gradeAkmViaApi(payload: {
  quizTitle: string;
  courseName: string;
  questions: Array<{
    id: number;
    type: string;
    points?: number;
    correctOptionId?: string;
    correctOptionIds?: string[];
    matchingPairs?: Array<{ left: string; right: string }>;
    dragItems?: Array<{ id: string; text: string; targetId: string }>;
    statements?: Array<{ id: string; statement: string; isTrue: boolean }>;
  }>;
  answers: Record<number, unknown>;
}): Promise<{
  scoreEarned: number;
  totalPossible: number;
  finalScore: number;
  statusLulus: 'TUNTAS' | 'REMIDI';
} | null> {
  try {
    const headers = await getBearerHeaders();
    const res = await fetch('/api/akm/grade', {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

// ===========================================================================
// FIRESTORE USER BOOTSTRAP & ROLE MANAGEMENT
// ===========================================================================
export async function ensureCloudUserProfile(user: User): Promise<CloudUserProfile> {
  const uid = sanitizeFirestoreId(user.uid, 'usr');
  const profilePath = `userProfiles/${uid}`;
  const privatePath = `userPrivate/${uid}`;

  try {
    const snap = await getDoc(doc(db, 'userProfiles', uid));
    if (snap.exists()) {
      const data = snap.data();
      const role: CloudRole = VALID_ROLES.includes(data.role) ? data.role : 'Siswa';
      const major: SchoolMajor = VALID_MAJORS.includes(data.major) ? data.major : 'TKJ';

      // Best effort sync private email if missing
      try {
        const privSnap = await getDoc(doc(db, 'userPrivate', uid));
        if (!privSnap.exists() && user.email) {
          await setDoc(doc(db, 'userPrivate', uid), {
            uid,
            email: clampText(user.email, 160, 'user@smkn1sidayu.sch.id'),
            nisnOrNip: role === 'Siswa' ? '0074128931' : 'NIP-SMKN1-SIDAYU',
            updatedAt: serverTimestamp(),
          });
        }
      } catch {
        // Ignore private sync error
      }

      return {
        uid,
        displayName: String(data.displayName || user.displayName || 'Pengguna LMS'),
        role,
        className: String(data.className || 'X TKJ 1'),
        major,
        email: user.email || undefined,
      };
    }

    const isBootstrapAdmin =
      Boolean(user.emailVerified) &&
      (user.email || '').toLowerCase() === ADMIN_BOOTSTRAP_EMAIL.toLowerCase();

    const initialRole: CloudRole = isBootstrapAdmin ? 'Admin' : 'Siswa';
    const initialClass = isBootstrapAdmin ? 'Admin IT SMKN 1 Sidayu' : 'X TKJ 1';
    const initialMajor: SchoolMajor = isBootstrapAdmin ? 'UMUM' : 'TKJ';
    const displayName = clampText(user.displayName || user.email?.split('@')[0], 120, 'Pengguna LMS');

    await setDoc(doc(db, 'userProfiles', uid), {
      uid,
      displayName,
      role: initialRole,
      className: initialClass,
      major: initialMajor,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await setDoc(doc(db, 'userPrivate', uid), {
      uid,
      email: clampText(user.email, 160, 'user@smkn1sidayu.sch.id'),
      nisnOrNip: isBootstrapAdmin ? 'ADM-001' : `007${uid.slice(0, 7)}`,
      updatedAt: serverTimestamp(),
    });

    return {
      uid,
      displayName,
      role: initialRole,
      className: initialClass,
      major: initialMajor,
      email: user.email || undefined,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${profilePath} / ${privatePath}`);
  }
}

export async function listUserProfilesForStaff(): Promise<CloudUserProfile[]> {
  if (!auth.currentUser) return [];
  const path = 'userProfiles';
  try {
    const q = query(collection(db, path), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        uid: String(data.uid || d.id),
        displayName: String(data.displayName || 'Pengguna'),
        role: VALID_ROLES.includes(data.role) ? data.role : 'Siswa',
        className: String(data.className || 'X TKJ 1'),
        major: VALID_MAJORS.includes(data.major) ? data.major : 'TKJ',
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateUserRoleAsAdmin(
  targetUid: string,
  nextRole: CloudRole,
  nextClassName?: string,
  nextMajor?: SchoolMajor
): Promise<void> {
  if (!auth.currentUser) return;
  const safeUid = sanitizeFirestoreId(targetUid, 'usr');
  const path = `userProfiles/${safeUid}`;
  try {
    const updatePayload: Record<string, unknown> = {
      role: nextRole,
      updatedAt: serverTimestamp(),
    };
    if (nextClassName) updatePayload.className = clampText(nextClassName, 60, 'X TKJ 1');
    if (nextMajor) updatePayload.major = nextMajor;
    await updateDoc(doc(db, 'userProfiles', safeUid), updatePayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ===========================================================================
// CLASSES & ENROLLMENTS
// ===========================================================================
export async function listCloudClasses(): Promise<CloudClassRecord[]> {
  if (!auth.currentUser) return [];
  const path = 'classes';
  try {
    const q = query(
      collection(db, path),
      where('major', 'in', VALID_MAJORS),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id || d.id),
        title: String(data.title || 'Kelas Kejuruan'),
        teacherName: String(data.teacherName || 'Guru SMKN 1 Sidayu'),
        teacherId: String(data.teacherId || ''),
        className: String(data.className || 'X TKJ 1'),
        major: VALID_MAJORS.includes(data.major) ? data.major : 'TKJ',
        joinCode: String(data.joinCode || 'SMK-101'),
        modulesCount: Number(data.modulesCount ?? 1),
        studentsCount: Number(data.studentsCount ?? 0),
        progress: Number(data.progress ?? 0),
        description: String(data.description || ''),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createCloudClass(input: {
  id: string;
  title: string;
  teacherName: string;
  className: string;
  major: string;
  joinCode: string;
  studentsCount: number;
  description: string;
}): Promise<CloudClassRecord | null> {
  const uid = auth.currentUser?.uid;
  if (!uid) return null;
  const safeId = sanitizeFirestoreId(input.id, 'cls');
  const path = `classes/${safeId}`;
  const payload = {
    id: safeId,
    title: clampText(input.title, 140, 'Kelas Baru'),
    teacherName: clampText(input.teacherName, 120, 'Guru SMKN 1 Sidayu'),
    teacherId: sanitizeFirestoreId(uid, 'usr'),
    className: clampText(input.className, 60, 'X TKJ 1'),
    major: normalizeMajor(input.major),
    joinCode: clampText(input.joinCode, 32, 'SMK-101'),
    modulesCount: 1,
    studentsCount: Math.max(0, Math.min(5000, Math.round(input.studentsCount || 0))),
    progress: 0,
    description: clampText(input.description, 500, ''),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'classes', safeId), payload);
    return {
      ...payload,
      teacherId: payload.teacherId,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function enrollInCloudClass(classId: string, studentName: string): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const safeClassId = sanitizeFirestoreId(classId, 'cls');
  const safeUid = sanitizeFirestoreId(uid, 'usr');
  const path = `classes/${safeClassId}/enrollments/${safeUid}`;
  try {
    await setDoc(doc(db, 'classes', safeClassId, 'enrollments', safeUid), {
      uid: safeUid,
      studentName: clampText(studentName, 120, 'Murid SMKN 1 Sidayu'),
      classId: safeClassId,
      joinedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

// ===========================================================================
// MATERIALS (WITH GOOGLE DRIVE LINK SUPPORT)
// ===========================================================================
export async function listMaterialsForCourse(courseId: string): Promise<CloudMaterialRecord[]> {
  if (!auth.currentUser) return [];
  const safeCourseId = sanitizeFirestoreId(courseId, 'cls');
  const path = 'materials';
  try {
    const q = query(
      collection(db, path),
      where('courseId', '==', safeCourseId),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id || d.id),
        courseId: String(data.courseId || safeCourseId),
        name: String(data.name || 'Materi'),
        fileType: String(data.fileType || 'PDF'),
        sizeLabel: String(data.sizeLabel || '1.0 MB'),
        driveUrl: typeof data.driveUrl === 'string' && data.driveUrl ? data.driveUrl : undefined,
        uploadedBy: String(data.uploadedBy || 'Guru'),
        authorId: String(data.authorId || ''),
        dateLabel: String(data.dateLabel || 'Hari ini'),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveCloudMaterial(input: {
  id: string;
  courseId: string;
  name: string;
  fileType: string;
  sizeLabel: string;
  driveUrl?: string;
  uploadedBy: string;
  dateLabel: string;
}): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const safeId = sanitizeFirestoreId(input.id, 'mat');
  const path = `materials/${safeId}`;

  const payload: Record<string, unknown> = {
    id: safeId,
    courseId: sanitizeFirestoreId(input.courseId, 'cls'),
    name: clampText(input.name, 200, 'Materi Pembelajaran'),
    fileType: clampText(input.fileType, 24, 'BERKAS').toUpperCase(),
    sizeLabel: clampText(input.sizeLabel, 32, 'Cloud Drive'),
    uploadedBy: clampText(input.uploadedBy, 120, 'Guru SMKN 1 Sidayu'),
    authorId: sanitizeFirestoreId(uid, 'usr'),
    dateLabel: clampText(input.dateLabel, 40, 'Hari ini'),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (input.driveUrl && isValidHttpsUrl(input.driveUrl)) {
    payload.driveUrl = input.driveUrl.trim();
  }

  try {
    await setDoc(doc(db, 'materials', safeId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCloudMaterial(
  id: string,
  updates: {
    name: string;
    fileType: string;
    sizeLabel: string;
    driveUrl?: string;
    dateLabel: string;
  }
): Promise<void> {
  if (!auth.currentUser) return;
  const safeId = sanitizeFirestoreId(id, 'mat');
  const path = `materials/${safeId}`;
  const payload: Record<string, unknown> = {
    name: clampText(updates.name, 200, 'Materi Pembelajaran'),
    fileType: clampText(updates.fileType, 24, 'BERKAS').toUpperCase(),
    sizeLabel: clampText(updates.sizeLabel, 32, 'Cloud Drive'),
    dateLabel: clampText(updates.dateLabel, 40, 'Hari ini'),
    updatedAt: serverTimestamp(),
  };
  if (updates.driveUrl && isValidHttpsUrl(updates.driveUrl)) {
    payload.driveUrl = updates.driveUrl.trim();
  }
  try {
    await updateDoc(doc(db, 'materials', safeId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCloudMaterial(id: string): Promise<void> {
  if (!auth.currentUser) return;
  const safeId = sanitizeFirestoreId(id, 'mat');
  const path = `materials/${safeId}`;
  try {
    await deleteDoc(doc(db, 'materials', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ===========================================================================
// CHANNEL POSTS
// ===========================================================================
export async function listPostsForCourse(courseId: string): Promise<CloudPostRecord[]> {
  if (!auth.currentUser) return [];
  const safeCourseId = sanitizeFirestoreId(courseId, 'cls');
  const path = 'posts';
  try {
    const q = query(collection(db, path), where('courseId', '==', safeCourseId), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id || d.id),
        courseId: String(data.courseId || safeCourseId),
        channel: String(data.channel || 'Umum'),
        postKind: data.postKind === 'announcement' ? 'announcement' : 'discussion',
        announcementTitle: data.announcementTitle ? String(data.announcementTitle) : undefined,
        authorName: String(data.authorName || 'Pengguna'),
        authorRole: String(data.authorRole || 'Murid'),
        authorId: String(data.authorId || ''),
        content: String(data.content || ''),
        attachmentName: data.attachmentName ? String(data.attachmentName) : undefined,
        driveUrl: data.driveUrl ? String(data.driveUrl) : undefined,
        likesCount: Number(data.likesCount ?? 0),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createCloudPost(input: {
  id: string;
  courseId: string;
  channel: string;
  postKind: 'discussion' | 'announcement';
  announcementTitle?: string;
  authorName: string;
  authorRole: string;
  content: string;
  attachmentName?: string;
  driveUrl?: string;
}): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const safeId = sanitizeFirestoreId(input.id, 'pst');
  const path = `posts/${safeId}`;
  const payload: Record<string, unknown> = {
    id: safeId,
    courseId: sanitizeFirestoreId(input.courseId, 'cls'),
    channel: clampText(input.channel, 80, 'Umum'),
    postKind: input.postKind,
    authorName: clampText(input.authorName, 120, 'Pengguna'),
    authorRole: clampText(input.authorRole, 60, 'Murid'),
    authorId: sanitizeFirestoreId(uid, 'usr'),
    content: clampText(input.content, 3000, '-'),
    likesCount: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (input.announcementTitle) {
    payload.announcementTitle = clampText(input.announcementTitle, 160);
  }
  if (input.attachmentName) {
    payload.attachmentName = clampText(input.attachmentName, 200);
  }
  if (input.driveUrl && isValidHttpsUrl(input.driveUrl)) {
    payload.driveUrl = input.driveUrl.trim();
  }
  try {
    await setDoc(doc(db, 'posts', safeId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCloudPostContent(
  postId: string,
  content: string,
  announcementTitle?: string
): Promise<void> {
  if (!auth.currentUser) return;
  const safeId = sanitizeFirestoreId(postId, 'pst');
  const path = `posts/${safeId}`;
  const payload: Record<string, unknown> = {
    content: clampText(content, 3000, '-'),
    updatedAt: serverTimestamp(),
  };
  if (announcementTitle !== undefined) {
    payload.announcementTitle = clampText(announcementTitle, 160);
  }
  try {
    await updateDoc(doc(db, 'posts', safeId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleCloudPostLike(postId: string, delta: 1 | -1): Promise<void> {
  if (!auth.currentUser) return;
  const safeId = sanitizeFirestoreId(postId, 'pst');
  const path = `posts/${safeId}`;
  try {
    await updateDoc(doc(db, 'posts', safeId), {
      likesCount: increment(delta),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCloudPost(postId: string): Promise<void> {
  if (!auth.currentUser) return;
  const safeId = sanitizeFirestoreId(postId, 'pst');
  const path = `posts/${safeId}`;
  try {
    await deleteDoc(doc(db, 'posts', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ===========================================================================
// TASKS & GRADES
// ===========================================================================
export async function listCloudTasks(isStaff: boolean): Promise<CloudTaskRecord[]> {
  if (!auth.currentUser) return [];
  const path = 'tasks';
  try {
    const q = isStaff
      ? query(collection(db, path), limit(50))
      : query(collection(db, path), where('status', '==', 'Terbit'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id || d.id),
        title: String(data.title || 'Tugas'),
        courseName: String(data.courseName || 'Kelas'),
        taskType: data.taskType === 'quiz' ? 'quiz' : 'assignment',
        dueLabel: String(data.dueLabel || 'Fleksibel'),
        pointsLabel: String(data.pointsLabel || '100 Poin'),
        status: data.status === 'Draf' ? 'Draf' : 'Terbit',
        instructions: data.instructions ? String(data.instructions) : undefined,
        attachmentName: data.attachmentName ? String(data.attachmentName) : undefined,
        driveUrl: data.driveUrl ? String(data.driveUrl) : undefined,
        authorId: String(data.authorId || ''),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createCloudTask(input: {
  id: string;
  title: string;
  courseName: string;
  taskType: 'quiz' | 'assignment';
  dueLabel: string;
  pointsLabel: string;
  status: 'Draf' | 'Terbit';
  instructions?: string;
  attachmentName?: string;
  driveUrl?: string;
}): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const safeId = sanitizeFirestoreId(input.id, 'tsk');
  const path = `tasks/${safeId}`;
  const payload: Record<string, unknown> = {
    id: safeId,
    title: clampText(input.title, 200, 'Tugas Baru'),
    courseName: clampText(input.courseName, 160, 'Kelas SMKN 1 Sidayu'),
    taskType: input.taskType,
    dueLabel: clampText(input.dueLabel, 80, 'Jadwal fleksibel'),
    pointsLabel: clampText(input.pointsLabel, 80, '100 Poin'),
    status: input.status,
    authorId: sanitizeFirestoreId(uid, 'usr'),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (input.instructions) payload.instructions = clampText(input.instructions, 2000);
  if (input.attachmentName) payload.attachmentName = clampText(input.attachmentName, 200);
  if (input.driveUrl && isValidHttpsUrl(input.driveUrl)) payload.driveUrl = input.driveUrl.trim();
  try {
    await setDoc(doc(db, 'tasks', safeId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function listCloudGrades(isStaffOrPrincipal: boolean): Promise<CloudGradeRecord[]> {
  const uid = auth.currentUser?.uid;
  if (!uid) return [];
  const path = 'grades';
  try {
    const q = isStaffOrPrincipal
      ? query(collection(db, path), limit(100))
      : query(collection(db, path), where('studentUid', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id || d.id),
        studentUid: String(data.studentUid || ''),
        studentName: String(data.studentName || 'Murid'),
        nisn: String(data.nisn || '-'),
        courseName: String(data.courseName || 'Mata Pelajaran'),
        quizTitle: String(data.quizTitle || 'Asesmen AKM'),
        tugasScore: Number(data.tugasScore ?? 0),
        kuisScore: Number(data.kuisScore ?? 0),
        praktikScore: Number(data.praktikScore ?? 0),
        avgScore: Number(data.avgScore ?? 0),
        statusLulus: data.statusLulus === 'REMIDI' ? 'REMIDI' : 'TUNTAS',
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveCloudGrade(input: Omit<CloudGradeRecord, 'studentUid'> & { studentUid?: string }): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const safeId = sanitizeFirestoreId(input.id, 'grd');
  const safeStudentUid = sanitizeFirestoreId(input.studentUid || uid, 'usr');
  const path = `grades/${safeId}`;
  const clampScore = (n: number) => Math.max(0, Math.min(100, Math.round(n * 10) / 10));

  try {
    await setDoc(doc(db, 'grades', safeId), {
      id: safeId,
      studentUid: safeStudentUid,
      studentName: clampText(input.studentName, 120, 'Murid'),
      nisn: clampText(input.nisn, 32, '0074128931'),
      courseName: clampText(input.courseName, 160, 'Mata Pelajaran'),
      quizTitle: clampText(input.quizTitle, 200, 'Asesmen CBT AKM'),
      tugasScore: clampScore(input.tugasScore),
      kuisScore: clampScore(input.kuisScore),
      praktikScore: clampScore(input.praktikScore),
      avgScore: clampScore(input.avgScore),
      statusLulus: input.statusLulus,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

// ===========================================================================
// JURNAL PKL & JURNAL REFLEKSI MURID
// ===========================================================================
export async function listCloudPklJournals(isStaffOrPrincipal: boolean): Promise<CloudPklJournalRecord[]> {
  const uid = auth.currentUser?.uid;
  if (!uid) return [];
  const path = 'pklJournals';
  try {
    const q = isStaffOrPrincipal
      ? query(collection(db, path), limit(100))
      : query(collection(db, path), where('studentUid', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id || d.id),
        studentUid: String(data.studentUid || ''),
        studentName: String(data.studentName || 'Murid'),
        nisn: String(data.nisn || '-'),
        className: String(data.className || 'X TKJ 1'),
        companyName: String(data.companyName || 'DU/DI'),
        date: String(data.date || ''),
        dayNumber: String(data.dayNumber || 'Hari ke-1'),
        timeIn: String(data.timeIn || '08:00'),
        timeOut: String(data.timeOut || '16:00'),
        division: String(data.division || ''),
        attendance: data.attendance === 'Izin' || data.attendance === 'Sakit' ? data.attendance : 'Hadir',
        activities: String(data.activities || ''),
        tools: data.tools ? String(data.tools) : '-',
        competency: data.competency ? String(data.competency) : '-',
        notes: data.notes ? String(data.notes) : '-',
        driveUrl: data.driveUrl ? String(data.driveUrl) : undefined,
        status: data.status === 'Terverifikasi Pembimbing' ? 'Terverifikasi Pembimbing' : 'Tercatat',
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createCloudPklJournal(input: {
  id: string;
  studentName: string;
  nisn: string;
  className: string;
  companyName: string;
  date: string;
  dayNumber: string;
  timeIn: string;
  timeOut: string;
  division: string;
  attendance: 'Hadir' | 'Izin' | 'Sakit';
  activities: string;
  tools?: string;
  competency?: string;
  notes?: string;
  driveUrl?: string;
}): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const safeId = sanitizeFirestoreId(input.id, 'pkl');
  const path = `pklJournals/${safeId}`;
  const payload: Record<string, unknown> = {
    id: safeId,
    studentUid: sanitizeFirestoreId(uid, 'usr'),
    studentName: clampText(input.studentName, 120, 'Murid'),
    nisn: clampText(input.nisn, 32, '0074128931'),
    className: clampText(input.className, 60, 'X TKJ 1'),
    companyName: clampText(input.companyName, 160, 'DU/DI Industri'),
    date: clampText(input.date, 20, new Date().toISOString().slice(0, 10)),
    dayNumber: clampText(input.dayNumber, 40, 'Hari ke-1'),
    timeIn: clampText(input.timeIn, 10, '08:00'),
    timeOut: clampText(input.timeOut, 10, '16:00'),
    division: clampText(input.division, 160, 'Unit Operasional DU/DI'),
    attendance: input.attendance,
    activities: clampText(input.activities, 3000, '-'),
    tools: clampText(input.tools, 500, '-'),
    competency: clampText(input.competency, 1000, '-'),
    notes: clampText(input.notes, 1000, '-'),
    status: 'Tercatat',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (input.driveUrl && isValidHttpsUrl(input.driveUrl)) {
    payload.driveUrl = input.driveUrl.trim();
  }
  try {
    await setDoc(doc(db, 'pklJournals', safeId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCloudPklJournal(
  id: string,
  updates: {
    companyName: string;
    date: string;
    dayNumber: string;
    timeIn: string;
    timeOut: string;
    division: string;
    attendance: 'Hadir' | 'Izin' | 'Sakit';
    activities: string;
    tools?: string;
    competency?: string;
    notes?: string;
    driveUrl?: string;
  }
): Promise<void> {
  if (!auth.currentUser) return;
  const safeId = sanitizeFirestoreId(id, 'pkl');
  const path = `pklJournals/${safeId}`;
  const payload: Record<string, unknown> = {
    companyName: clampText(updates.companyName, 160, 'DU/DI Industri'),
    date: clampText(updates.date, 20, new Date().toISOString().slice(0, 10)),
    dayNumber: clampText(updates.dayNumber, 40, 'Hari ke-1'),
    timeIn: clampText(updates.timeIn, 10, '08:00'),
    timeOut: clampText(updates.timeOut, 10, '16:00'),
    division: clampText(updates.division, 160, 'Unit Operasional DU/DI'),
    attendance: updates.attendance,
    activities: clampText(updates.activities, 3000, '-'),
    tools: clampText(updates.tools, 500, '-'),
    competency: clampText(updates.competency, 1000, '-'),
    notes: clampText(updates.notes, 1000, '-'),
    updatedAt: serverTimestamp(),
  };
  if (updates.driveUrl && isValidHttpsUrl(updates.driveUrl)) {
    payload.driveUrl = updates.driveUrl.trim();
  }
  try {
    await updateDoc(doc(db, 'pklJournals', safeId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCloudPklJournal(id: string): Promise<void> {
  if (!auth.currentUser) return;
  const safeId = sanitizeFirestoreId(id, 'pkl');
  const path = `pklJournals/${safeId}`;
  try {
    await deleteDoc(doc(db, 'pklJournals', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function listCloudReflectionJournals(
  isStaffOrPrincipal: boolean
): Promise<CloudReflectionJournalRecord[]> {
  const uid = auth.currentUser?.uid;
  if (!uid) return [];
  const path = 'reflectionJournals';
  try {
    const q = isStaffOrPrincipal
      ? query(collection(db, path), limit(100))
      : query(collection(db, path), where('studentUid', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id || d.id),
        studentUid: String(data.studentUid || ''),
        studentName: String(data.studentName || 'Murid'),
        className: String(data.className || 'X TKJ 1'),
        date: String(data.date || ''),
        subject: String(data.subject || 'Pembelajaran Kejuruan'),
        contextType:
          data.contextType === 'Kegiatan PKL' ? 'Kegiatan PKL' : 'Pembelajaran Kelas',
        methodId: ['segitiga', 'kulkas', '4f', 'what_so_now', 'deal'].includes(data.methodId)
          ? data.methodId
          : 'segitiga',
        answers:
          data.answers && typeof data.answers === 'object'
            ? (data.answers as Record<string, string>)
            : {},
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveCloudReflectionJournal(
  input: Omit<CloudReflectionJournalRecord, 'studentUid'>,
  isUpdate = false
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const safeId = sanitizeFirestoreId(input.id, 'ref');
  const path = `reflectionJournals/${safeId}`;

  const cleanAnswers: Record<string, string> = {};
  Object.entries(input.answers || {})
    .slice(0, 10)
    .forEach(([k, v]) => {
      const key = clampText(k, 40);
      const val = clampText(v, 1500);
      if (key && val) cleanAnswers[key] = val;
    });
  if (Object.keys(cleanAnswers).length === 0) {
    cleanAnswers.catatan = '-';
  }

  try {
    if (isUpdate) {
      await updateDoc(doc(db, 'reflectionJournals', safeId), {
        date: clampText(input.date, 20, new Date().toISOString().slice(0, 10)),
        subject: clampText(input.subject, 200, 'Pembelajaran Kejuruan'),
        contextType: input.contextType,
        methodId: input.methodId,
        answers: cleanAnswers,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'reflectionJournals', safeId), {
        id: safeId,
        studentUid: sanitizeFirestoreId(uid, 'usr'),
        studentName: clampText(input.studentName, 120, 'Murid'),
        className: clampText(input.className, 60, 'X TKJ 1'),
        date: clampText(input.date, 20, new Date().toISOString().slice(0, 10)),
        subject: clampText(input.subject, 200, 'Pembelajaran Kejuruan'),
        contextType: input.contextType,
        methodId: input.methodId,
        answers: cleanAnswers,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(
      error,
      isUpdate ? OperationType.UPDATE : OperationType.CREATE,
      path
    );
  }
}

export async function deleteCloudReflectionJournal(id: string): Promise<void> {
  if (!auth.currentUser) return;
  const safeId = sanitizeFirestoreId(id, 'ref');
  const path = `reflectionJournals/${safeId}`;
  try {
    await deleteDoc(doc(db, 'reflectionJournals', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
