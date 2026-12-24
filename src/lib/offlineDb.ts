/**
 * IndexedDB Offline Support for CAPACITY CONNECT (Section 20).
 * Stores:
 *   1. authorized course syllabus, notes, and chatbot docs (`course_cache`)
 *   2. idempotent queued assessment submissions (`submission_queue`)
 * Never stores authentication tokens or unauthorized content.
 */

const DB_NAME = 'capacity_connect_offline';
const DB_VERSION = 1;

export type QueueItemState = 'QUEUED' | 'SYNCING' | 'SUBMITTED' | 'REJECTED' | 'CONFLICT';

export interface CachedCourseBundle {
  courseId: string;
  cachedAt: string;
  course: Record<string, unknown>;
  modules: Array<Record<string, unknown>>;
  chatbotDocs: Array<{ id: string; source_type: string; title: string; content: string; tags: string }>;
}

export interface QueuedSubmission {
  id: string; // attemptToken acts as idempotency key
  assessmentType: 'EXERCISE' | 'TEST';
  assessmentId: string;
  assessmentTitle: string;
  courseId: string;
  attemptToken: string;
  assessmentVersionId: string;
  answers: Array<{ questionId: string; selectedOptionIndex: number | null; timeSpentSec: number }>;
  queuedAt: string;
  state: QueueItemState;
  lastError?: string;
}

function openOfflineDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('course_cache')) {
        db.createObjectStore('course_cache', { keyPath: 'courseId' });
      }
      if (!db.objectStoreNames.contains('submission_queue')) {
        db.createObjectStore('submission_queue', { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveCourseBundleOffline(bundle: CachedCourseBundle): Promise<void> {
  const db = await openOfflineDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('course_cache', 'readwrite');
    tx.objectStore('course_cache').put(bundle);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getCourseBundleOffline(courseId: string): Promise<CachedCourseBundle | null> {
  const db = await openOfflineDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('course_cache', 'readonly');
    const req = tx.objectStore('course_cache').get(courseId);
    req.onsuccess = () => resolve((req.result as CachedCourseBundle) ?? null);
    req.onerror = () => reject(req.error);
  });
}

export async function listOfflineBundles(): Promise<CachedCourseBundle[]> {
  const db = await openOfflineDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('course_cache', 'readonly');
    const req = tx.objectStore('course_cache').getAll();
    req.onsuccess = () => resolve((req.result as CachedCourseBundle[]) ?? []);
    req.onerror = () => reject(req.error);
  });
}

export async function queueSubmissionOffline(item: QueuedSubmission): Promise<void> {
  const db = await openOfflineDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('submission_queue', 'readwrite');
    tx.objectStore('submission_queue').put(item);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function listQueuedSubmissions(): Promise<QueuedSubmission[]> {
  const db = await openOfflineDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('submission_queue', 'readonly');
    const req = tx.objectStore('submission_queue').getAll();
    req.onsuccess = () => resolve((req.result as QueuedSubmission[]) ?? []);
    req.onerror = () => reject(req.error);
  });
}

export async function updateQueuedSubmissionState(
  id: string,
  state: QueueItemState,
  lastError?: string
): Promise<void> {
  const db = await openOfflineDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('submission_queue', 'readwrite');
    const store = tx.objectStore('submission_queue');
    const getReq = store.get(id);
    getReq.onsuccess = () => {
      const existing = getReq.result as QueuedSubmission | undefined;
      if (existing) {
        store.put({ ...existing, state, lastError });
      }
    };
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function removeQueuedSubmission(id: string): Promise<void> {
  const db = await openOfflineDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('submission_queue', 'readwrite');
    tx.objectStore('submission_queue').delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}
