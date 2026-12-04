import { initializeApp } from 'firebase/app';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import type { ChoiceKey, EventResponse, ScheduleEvent, SiteSettings } from './types';

const firebaseConfig = {
  projectId: 'nittei-onasu',
  appId: '1:350776035362:web:9ab38a3a49663af2f2e27b',
  storageBucket: 'nittei-onasu.firebasestorage.app',
  apiKey: 'AIzaSyCzWqLM2QLaKl5WpmP_yDCrzo1YVV5ryKM',
  authDomain: 'nittei-onasu.firebaseapp.com',
  messagingSenderId: '350776035362',
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);

const SETTINGS_DOC = doc(db, 'meta', 'settings');

export async function getSiteSettings(): Promise<SiteSettings> {
  const snap = await getDoc(SETTINGS_DOC);
  if (!snap.exists()) {
    return { defaultEventId: null, updatedAt: 0 };
  }
  const data = snap.data();
  return {
    defaultEventId: typeof data.defaultEventId === 'string' ? data.defaultEventId : null,
    updatedAt: typeof data.updatedAt === 'number' ? data.updatedAt : 0,
  };
}

export async function setDefaultEventId(eventId: string | null): Promise<void> {
  await setDoc(SETTINGS_DOC, {
    defaultEventId: eventId,
    updatedAt: Date.now(),
  });
}

export function subscribeSiteSettings(cb: (settings: SiteSettings) => void): Unsubscribe {
  return onSnapshot(SETTINGS_DOC, (snap) => {
    if (!snap.exists()) {
      cb({ defaultEventId: null, updatedAt: 0 });
      return;
    }
    const data = snap.data();
    cb({
      defaultEventId: typeof data.defaultEventId === 'string' ? data.defaultEventId : null,
      updatedAt: typeof data.updatedAt === 'number' ? data.updatedAt : 0,
    });
  });
}

export async function listEvents(): Promise<ScheduleEvent[]> {
  const q = query(collection(db, 'events'), orderBy('createdAt', 'desc'));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({
    ...(d.data() as Omit<ScheduleEvent, 'id'>),
    id: d.id,
  }));
}

export function subscribeEvents(
  cb: (events: ScheduleEvent[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const q = query(collection(db, 'events'), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => ({
        ...(d.data() as Omit<ScheduleEvent, 'id'>),
        id: d.id,
      }));
      cb(items);
    },
    (err) => onError?.(err)
  );
}

export async function getEvent(eventId: string): Promise<ScheduleEvent | null> {
  const snap = await getDoc(doc(db, 'events', eventId));
  if (!snap.exists()) return null;
  return {
    ...(snap.data() as Omit<ScheduleEvent, 'id'>),
    id: snap.id,
  };
}

export function subscribeEvent(
  eventId: string,
  cb: (event: ScheduleEvent | null) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  return onSnapshot(
    doc(db, 'events', eventId),
    (snap) => {
      if (!snap.exists()) {
        cb(null);
        return;
      }
      cb({
        ...(snap.data() as Omit<ScheduleEvent, 'id'>),
        id: snap.id,
      });
    },
    (err) => onError?.(err)
  );
}

export async function saveEvent(event: ScheduleEvent): Promise<void> {
  const { id, ...payload } = event;
  await setDoc(doc(db, 'events', id), payload);
}

export async function deleteEvent(eventId: string): Promise<void> {
  // サブコレクションの回答を先に削除
  const responsesSnap = await getDocs(collection(db, 'events', eventId, 'responses'));
  const batch = writeBatch(db);
  responsesSnap.docs.forEach((d) => batch.delete(d.ref));
  batch.delete(doc(db, 'events', eventId));
  await batch.commit();

  // デフォルト設定だった場合は解除
  const settings = await getSiteSettings();
  if (settings.defaultEventId === eventId) {
    await setDefaultEventId(null);
  }
}

export function subscribeResponses(
  eventId: string,
  cb: (responses: EventResponse[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const q = query(collection(db, 'events', eventId, 'responses'), orderBy('createdAt', 'asc'));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => ({
        ...(d.data() as Omit<EventResponse, 'id'>),
        id: d.id,
      }));
      cb(items);
    },
    (err) => onError?.(err)
  );
}

export async function getResponseCount(eventId: string): Promise<number> {
  const snap = await getDocs(collection(db, 'events', eventId, 'responses'));
  return snap.size;
}

export async function submitResponse(
  eventId: string,
  data: {
    name: string;
    answers: Record<string, ChoiceKey>;
    comment?: string;
  },
  existingResponseId?: string
): Promise<string> {
  const now = Date.now();
  const responsesCol = collection(db, 'events', eventId, 'responses');
  if (existingResponseId) {
    const ref = doc(responsesCol, existingResponseId);
    await updateDoc(ref, {
      name: data.name.trim(),
      answers: data.answers,
      comment: data.comment?.trim() || '',
      updatedAt: now,
    });
    return existingResponseId;
  }

  const ref = doc(responsesCol);
  await setDoc(ref, {
    name: data.name.trim(),
    answers: data.answers,
    comment: data.comment?.trim() || '',
    createdAt: now,
    updatedAt: now,
  });
  return ref.id;
}

export async function deleteResponse(eventId: string, responseId: string): Promise<void> {
  await deleteDoc(doc(db, 'events', eventId, 'responses', responseId));
}
