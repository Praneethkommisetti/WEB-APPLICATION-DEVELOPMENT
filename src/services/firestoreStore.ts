import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import type {
  AIModeId,
  ChatMessage,
  Conversation,
  EssayOutline,
  KnowledgeMapRecord,
  ResearchReport,
  UserProfile,
  VerificationClaim,
  WritingDocument,
} from '../types/essaycraft';
import {
  parseMessageWithVisuals,
  serializeMessageWithVisuals,
} from '../utils/visualSerialization';

/**
 * Tracks documents confirmed to exist in Firestore for the current user session
 * so creates call setDoc directly (avoiding getDoc on missing docs, which fails
 * owner-only `allow get` security rules evaluating resource.data.ownerId).
 */
const knownCloudPaths = new Set<string>();

function trackKey(uid: string, path: string): string {
  return `${uid}:${path}`;
}

function getErrorCode(error: unknown): string {
  return typeof error === 'object' && error !== null && 'code' in error
    ? String((error as { code?: unknown }).code || '')
    : '';
}

function safeId(prefix: string, raw?: string): string {
  const base = (raw || `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`)
    .replace(/[^a-zA-Z0-9_-]/g, '-')
    .slice(0, 120);
  return base || `${prefix}-${Date.now()}`;
}

/** Recursively strips `undefined` fields because Firestore rejects them. */
function sanitizeForFirestore<T>(value: T): T {
  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== undefined)
      .map((item) => sanitizeForFirestore(item)) as unknown as T;
  }
  if (value && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = sanitizeForFirestore(v);
      }
    }
    return out as T;
  }
  return value;
}

async function upsertOwnedDocument(
  collectionName: string,
  id: string,
  uid: string,
  payload: Record<string, unknown>
): Promise<void> {
  const path = `${collectionName}/${id}`;
  const key = trackKey(uid, path);
  const ref = doc(db, collectionName, id);
  const cleanPayload = sanitizeForFirestore(payload);
  const alreadyExists = knownCloudPaths.has(key);

  if (alreadyExists) {
    try {
      await updateDoc(ref, cleanPayload);
      return;
    } catch (error) {
      const code = getErrorCode(error);
      if (code === 'not-found') {
        knownCloudPaths.delete(key);
        try {
          await setDoc(ref, { ...cleanPayload, createdAt: serverTimestamp() });
          knownCloudPaths.add(key);
          return;
        } catch (createErr) {
          handleFirestoreError(createErr, OperationType.CREATE, path);
        }
      }
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  // Not yet confirmed in cloud: attempt create directly with setDoc (zero getDoc read!)
  try {
    await setDoc(ref, { ...cleanPayload, createdAt: serverTimestamp() });
    knownCloudPaths.add(key);
  } catch (error) {
    const code = getErrorCode(error);
    // If doc already existed in Firestore before client hydration finished,
    // allow create fails because allow update checks immutable createdAt -> retry updateDoc.
    if (code === 'permission-denied') {
      try {
        await updateDoc(ref, cleanPayload);
        knownCloudPaths.add(key);
        return;
      } catch (updateErr) {
        handleFirestoreError(updateErr, OperationType.UPDATE, path);
      }
    }
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function saveUserProfileToCloud(profile: UserProfile): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid || uid !== profile.uid) return;
  const path = `users/${uid}`;
  try {
    const ref = doc(db, 'users', uid);
    const snap = await getDoc(ref);
    const base = sanitizeForFirestore({
      uid,
      displayName: (profile.displayName || 'Scholar').slice(0, 120),
      email: (profile.email || '').slice(0, 254),
      ...(profile.photoURL ? { photoURL: profile.photoURL.slice(0, 1000) } : {}),
      preferredLanguage: (profile.preferredLanguage || 'English').slice(0, 60),
      academicLevel: (profile.academicLevel || 'Undergraduate').slice(0, 80),
      defaultCitationStyle: (profile.defaultCitationStyle || 'APA').slice(0, 40),
      writingGoalWords: Math.max(0, Math.min(100000, Math.round(profile.writingGoalWords || 1000))),
      reduceMotion: Boolean(profile.reduceMotion),
      fontSizeScale: profile.fontSizeScale || 'normal',
      updatedAt: serverTimestamp(),
    });
    if (!snap.exists()) {
      await setDoc(ref, { ...base, createdAt: serverTimestamp() });
    } else {
      await updateDoc(ref, base);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadUserProfileFromCloud(uid: string): Promise<Partial<UserProfile> | null> {
  if (!auth.currentUser || auth.currentUser.uid !== uid) return null;
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      displayName: data.displayName,
      preferredLanguage: data.preferredLanguage,
      academicLevel: data.academicLevel,
      defaultCitationStyle: data.defaultCitationStyle,
      writingGoalWords: data.writingGoalWords,
      reduceMotion: data.reduceMotion,
      fontSizeScale: data.fontSizeScale,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function checkIsAdminInCloud(uid: string): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function saveOutlineToCloud(outline: EssayOutline): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const id = safeId('outline', outline.id);
  const payload = {
    ownerId: uid,
    topic: (outline.topic || 'Untitled Topic').slice(0, 500),
    suggestedTitle: (outline.suggestedTitle || '').slice(0, 300),
    wordLimit: Math.max(100, Math.min(25000, Math.round(outline.wordLimit || 1000))),
    essayType: (outline.essayType || 'Argumentative').slice(0, 60),
    academicLevel: (outline.academicLevel || 'Undergraduate').slice(0, 80),
    language: (outline.language || 'English').slice(0, 60),
    tone: (outline.tone || 'Academic & Formal').slice(0, 80),
    bodyParagraphCount: Math.max(1, Math.min(12, Math.round(outline.bodyParagraphCount || 3))),
    citationStyle: (outline.citationStyle || 'APA').slice(0, 40),
    additionalInstructions: (outline.additionalInstructions || '').slice(0, 2000),
    topicExplanation: (outline.topicExplanation || '').slice(0, 5000),
    essayObjective: (outline.essayObjective || '').slice(0, 3000),
    introductionHook: (outline.introductionHook || '').slice(0, 2000),
    backgroundContext: (outline.backgroundContext || '').slice(0, 5000),
    thesisStatement: (outline.thesisStatement || '').slice(0, 3000),
    conclusionTakeaway: (outline.conclusionTakeaway || '').slice(0, 3000),
    researchSuggestions: (outline.researchSuggestions || []).slice(0, 20).map(String),
    sections: (outline.sections || []).slice(0, 20),
    updatedAt: serverTimestamp(),
  };
  await upsertOwnedDocument('outlines', id, uid, payload);
}

export async function loadOutlinesFromCloud(): Promise<EssayOutline[]> {
  const uid = auth.currentUser?.uid;
  if (!uid) return [];
  const path = 'outlines';
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), orderBy('updatedAt', 'desc'), limit(40));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      knownCloudPaths.add(trackKey(uid, `outlines/${d.id}`));
      const data = d.data();
      return {
        ...(data as unknown as EssayOutline),
        id: d.id,
        createdAt: data.createdAt?.toDate?.()?.toISOString?.() || new Date().toISOString(),
        updatedAt: data.updatedAt?.toDate?.()?.toISOString?.() || new Date().toISOString(),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveDocumentToCloud(docItem: WritingDocument): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const id = safeId('doc', docItem.id);
  const payload = {
    ownerId: uid,
    title: (docItem.title || 'Untitled Draft').slice(0, 240),
    folder: (docItem.folder || 'General').slice(0, 100),
    tags: (docItem.tags || []).slice(0, 15).map(String),
    favorite: Boolean(docItem.favorite),
    archived: Boolean(docItem.archived),
    trashed: Boolean(docItem.trashed),
    contentHtml: (docItem.contentHtml || '').slice(0, 200000),
    outlineSections: (docItem.outlineSections || []).slice(0, 20),
    targetWords: Math.max(0, Math.min(100000, Math.round(docItem.targetWords || 0))),
    wordCount: Math.max(0, Math.min(100000, Math.round(docItem.wordCount || 0))),
    citationStyle: (docItem.citationStyle || 'APA').slice(0, 40),
    references: (docItem.references || []).slice(0, 100),
    shareEnabled: Boolean(docItem.shareEnabled),
    shareRole: docItem.shareRole === 'editor' ? 'editor' : 'viewer',
    updatedAt: serverTimestamp(),
  };
  await upsertOwnedDocument('documents', id, uid, payload);
}

export async function loadDocumentsFromCloud(): Promise<WritingDocument[]> {
  const uid = auth.currentUser?.uid;
  if (!uid) return [];
  const path = 'documents';
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), orderBy('updatedAt', 'desc'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      knownCloudPaths.add(trackKey(uid, `documents/${d.id}`));
      const data = d.data();
      return {
        ...(data as unknown as WritingDocument),
        id: d.id,
        versions: [],
        createdAt: data.createdAt?.toDate?.()?.toISOString?.() || new Date().toISOString(),
        updatedAt: data.updatedAt?.toDate?.()?.toISOString?.() || new Date().toISOString(),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function deleteCloudRecord(collectionName: string, id: string): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const safeDocId = safeId(collectionName, id);
  const path = `${collectionName}/${safeDocId}`;
  try {
    await deleteDoc(doc(db, collectionName, safeDocId));
    knownCloudPaths.delete(trackKey(uid, path));
  } catch (error) {
    const code = getErrorCode(error);
    if (code === 'not-found') {
      knownCloudPaths.delete(trackKey(uid, path));
      return;
    }
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveConversationHeader(conv: Conversation): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const id = safeId('conv', conv.id);
  const payload = {
    ownerId: uid,
    title: (conv.title || 'New Conversation').slice(0, 200),
    mode: (conv.mode || 'detailed').slice(0, 40),
    pinned: Boolean(conv.pinned),
    archived: Boolean(conv.archived),
    trashed: Boolean(conv.trashed),
    updatedAt: serverTimestamp(),
  };
  await upsertOwnedDocument('conversations', id, uid, payload);
}

export async function saveConversationMessage(convId: string, message: ChatMessage): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const safeConvId = safeId('conv', convId);
  const safeMsgId = safeId('msg', message.id);
  const content = serializeMessageWithVisuals(message.content || '', message.visuals).slice(0, 40000);
  if (!content) return;

  const path = `conversations/${safeConvId}/messages/${safeMsgId}`;
  const key = trackKey(uid, path);
  const ref = doc(db, 'conversations', safeConvId, 'messages', safeMsgId);
  const updateFields = sanitizeForFirestore({
    content,
    ...(message.feedback !== undefined ? { feedback: message.feedback } : {}),
  });

  if (knownCloudPaths.has(key)) {
    try {
      await updateDoc(ref, updateFields);
      return;
    } catch (error) {
      const code = getErrorCode(error);
      if (code !== 'not-found') {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
      knownCloudPaths.delete(key);
    }
  }

  try {
    await setDoc(
      ref,
      sanitizeForFirestore({
        ownerId: uid,
        role: message.role === 'assistant' ? 'assistant' : 'user',
        content,
        ...(message.mode ? { mode: String(message.mode).slice(0, 40) } : {}),
        ...(message.language ? { language: String(message.language).slice(0, 60) } : {}),
        ...(message.feedback !== undefined ? { feedback: message.feedback } : {}),
        createdAt: serverTimestamp(),
      })
    );
    knownCloudPaths.add(key);
  } catch (error) {
    const code = getErrorCode(error);
    if (code === 'permission-denied') {
      try {
        await updateDoc(ref, updateFields);
        knownCloudPaths.add(key);
        return;
      } catch (updateErr) {
        handleFirestoreError(updateErr, OperationType.UPDATE, path);
      }
    }
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteConversationMessagesFromCloud(
  convId: string,
  messageIds: string[]
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid || messageIds.length === 0) return;
  const safeConvId = safeId('conv', convId);
  for (const rawId of messageIds) {
    const safeMsgId = safeId('msg', rawId);
    const path = `conversations/${safeConvId}/messages/${safeMsgId}`;
    try {
      await deleteDoc(doc(db, 'conversations', safeConvId, 'messages', safeMsgId));
      knownCloudPaths.delete(trackKey(uid, path));
    } catch {
      // Ignore already-deleted message
    }
  }
}

export async function deleteConversationFromCloud(convId: string): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const safeConvId = safeId('conv', convId);
  try {
    const msgsQuery = query(
      collection(db, 'conversations', safeConvId, 'messages'),
      where('ownerId', '==', uid),
      limit(200)
    );
    const msgsSnap = await getDocs(msgsQuery);
    await Promise.all(
      msgsSnap.docs.map(async (msgDoc) => {
        try {
          await deleteDoc(msgDoc.ref);
          knownCloudPaths.delete(trackKey(uid, `conversations/${safeConvId}/messages/${msgDoc.id}`));
        } catch {
          // ignore
        }
      })
    );
  } catch {
    // Subcollection may not exist yet in cloud
  }
  await deleteCloudRecord('conversations', safeConvId);
}

export async function loadConversationsFromCloud(): Promise<Conversation[]> {
  const uid = auth.currentUser?.uid;
  if (!uid) return [];
  const path = 'conversations';
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), orderBy('updatedAt', 'desc'), limit(40));
    const snap = await getDocs(q);
    const results: Conversation[] = [];

    for (const convDoc of snap.docs) {
      knownCloudPaths.add(trackKey(uid, `conversations/${convDoc.id}`));
      const data = convDoc.data();
      let messages: ChatMessage[] = [];
      try {
        const msgQ = query(
          collection(db, 'conversations', convDoc.id, 'messages'),
          where('ownerId', '==', uid),
          orderBy('createdAt', 'asc'),
          limit(150)
        );
        const msgSnap = await getDocs(msgQ);
        messages = msgSnap.docs.map((md) => {
          knownCloudPaths.add(trackKey(uid, `conversations/${convDoc.id}/messages/${md.id}`));
          const m = md.data();
          const parsed = parseMessageWithVisuals(String(m.content || ''));
          return {
            id: md.id,
            role: m.role === 'assistant' ? 'assistant' : 'user',
            content: parsed.content,
            ...(parsed.visuals ? { visuals: parsed.visuals } : {}),
            mode: (m.mode || undefined) as AIModeId | undefined,
            language: m.language || undefined,
            feedback: m.feedback === 'up' || m.feedback === 'down' ? m.feedback : null,
            createdAt: m.createdAt?.toDate?.()?.toISOString?.() || new Date().toISOString(),
          };
        });
      } catch {
        // Leave messages empty if index isn't provisioned yet
      }

      results.push({
        id: convDoc.id,
        title: String(data.title || 'New Conversation'),
        mode: (data.mode || 'detailed') as AIModeId,
        pinned: Boolean(data.pinned),
        archived: Boolean(data.archived),
        trashed: Boolean(data.trashed),
        messages,
        createdAt: data.createdAt?.toDate?.()?.toISOString?.() || new Date().toISOString(),
        updatedAt: data.updatedAt?.toDate?.()?.toISOString?.() || new Date().toISOString(),
      });
    }

    return results;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveKnowledgeMapToCloud(map: KnowledgeMapRecord): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const id = safeId('map', map.id);
  const payload = {
    ownerId: uid,
    title: (map.title || 'Concept Map').slice(0, 240),
    topic: (map.topic || 'General').slice(0, 500),
    nodes: (map.nodes || []).slice(0, 60),
    edges: (map.edges || []).slice(0, 120),
    updatedAt: serverTimestamp(),
  };
  await upsertOwnedDocument('knowledgeMaps', id, uid, payload);
}

export async function saveResearchReportToCloud(report: ResearchReport): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const id = safeId('research', report.id);
  const path = `researchReports/${id}`;
  try {
    await setDoc(
      doc(db, 'researchReports', id),
      sanitizeForFirestore({
        ownerId: uid,
        query: (report.query || 'Research').slice(0, 1000),
        subtopics: (report.subtopics || []).slice(0, 20).map(String),
        summary: (report.summary || 'No summary generated.').slice(0, 40000),
        comparativeFindings: (report.comparativeFindings || '').slice(0, 20000),
        contradictions: (report.contradictions || '').slice(0, 20000),
        limitations: (report.limitations || '').slice(0, 20000),
        furtherResearch: (report.furtherResearch || []).slice(0, 20).map(String),
        sources: (report.sources || []).slice(0, 50),
        searchPerformed: Boolean(report.searchPerformed),
        createdAt: serverTimestamp(),
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function saveVerificationToCloud(claim: VerificationClaim): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const id = safeId('verify', claim.id);
  const path = `verifications/${id}`;
  try {
    await setDoc(
      doc(db, 'verifications', id),
      sanitizeForFirestore({
        ownerId: uid,
        claim: (claim.claim || 'Claim').slice(0, 2000),
        claimType: claim.claimType || 'factual',
        status: claim.status,
        outdatedWarning: (claim.outdatedWarning || '').slice(0, 1000),
        evidenceSummary: (claim.evidenceSummary || '').slice(0, 6000),
        explanation: (claim.explanation || '').slice(0, 6000),
        suggestedCorrection: (claim.suggestedCorrection || '').slice(0, 2000),
        sources: (claim.sources || []).slice(0, 30),
        createdAt: serverTimestamp(),
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function submitFeedbackToCloud(
  category: 'bug' | 'feature' | 'general' | 'response',
  message: string
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Please sign in to submit feedback to the cloud.');
  const id = safeId('fb');
  const path = `feedback/${id}`;
  try {
    await setDoc(doc(db, 'feedback', id), {
      ownerId: uid,
      category,
      message: message.trim().slice(0, 4000),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}
