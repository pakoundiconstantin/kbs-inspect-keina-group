import { api, type CreateInspection } from "@/lib/api";

type StoredInspection = {
  key: string;
  technicianEmail: string;
  equipmentKey: string;
  payload: CreateInspection;
  updatedAt: number;
};

const DATABASE_NAME = "kbs-inspect-offline";
const DATABASE_VERSION = 1;
const DRAFTS_STORE = "drafts";
const OUTBOX_STORE = "outbox";
let activeSync: Promise<{ synced: number; remaining: number }> | undefined;

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(DRAFTS_STORE)) {
        database.createObjectStore(DRAFTS_STORE, { keyPath: "key" });
      }
      if (!database.objectStoreNames.contains(OUTBOX_STORE)) {
        database.createObjectStore(OUTBOX_STORE, { keyPath: "key" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error("Impossible d’ouvrir les brouillons locaux."));
  });
}

function runRequest<T>(
  storeName: string,
  operation: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  return openDatabase().then(
    (database) =>
      new Promise<T>((resolve, reject) => {
        const transaction = database.transaction(storeName, "readwrite");
        const request = operation(transaction.objectStore(storeName));
        let result: T;
        request.onsuccess = () => {
          result = request.result;
        };
        request.onerror = () =>
          reject(request.error ?? new Error("Impossible d’enregistrer le brouillon local."));
        transaction.oncomplete = () => {
          database.close();
          resolve(result);
        };
        transaction.onerror = () => {
          database.close();
          reject(transaction.error ?? new Error("Échec de la sauvegarde locale."));
        };
        transaction.onabort = () => {
          database.close();
          reject(transaction.error ?? new Error("Sauvegarde locale interrompue."));
        };
      }),
  );
}

function draftKey(technicianEmail: string, equipmentKey: string) {
  return `${technicianEmail.trim().toLowerCase()}:${equipmentKey}`;
}

function hasInspectionProgress(payload: CreateInspection) {
  const hasIdentity = [
    payload.company,
    payload.site,
    payload.equipmentNumber,
    payload.position,
  ].some((value) => value.trim().length > 0);
  const answers = payload.details["answers"];
  const hasAnswers =
    answers !== null &&
    typeof answers === "object" &&
    Object.values(answers).some(
      (answer) =>
        answer !== null &&
        typeof answer === "object" &&
        Object.values(answer).some((value) => typeof value === "string" && value.trim().length > 0),
    );
  const measures = payload.details["measures"];
  const hasMeasures =
    measures !== null &&
    typeof measures === "object" &&
    Object.values(measures).some((value) => typeof value === "string" && value.trim().length > 0);
  const recommendation = payload.details["recommendation"];
  return (
    hasIdentity ||
    hasAnswers ||
    hasMeasures ||
    (typeof recommendation === "string" && recommendation.trim().length > 0)
  );
}

export function newSubmissionId(): string {
  return globalThis.crypto.randomUUID();
}

export async function saveInspectionDraft(
  technicianEmail: string,
  equipmentKey: string,
  payload: CreateInspection,
) {
  const key = draftKey(technicianEmail, equipmentKey);
  if (!hasInspectionProgress(payload)) {
    await runRequest(DRAFTS_STORE, (store) => store.delete(key));
    return;
  }
  const record: StoredInspection = {
    key,
    technicianEmail: technicianEmail.trim().toLowerCase(),
    equipmentKey,
    payload,
    updatedAt: Date.now(),
  };
  await runRequest(DRAFTS_STORE, (store) => store.put(record));
}

export async function loadInspectionDraft(technicianEmail: string, equipmentKey: string) {
  return runRequest<StoredInspection | undefined>(DRAFTS_STORE, (store) =>
    store.get(draftKey(technicianEmail, equipmentKey)),
  );
}

export async function deleteInspectionDraft(technicianEmail: string, equipmentKey: string) {
  await runRequest(DRAFTS_STORE, (store) => store.delete(draftKey(technicianEmail, equipmentKey)));
}

export async function listTechnicianDrafts(technicianEmail: string) {
  const drafts = await runRequest<StoredInspection[]>(DRAFTS_STORE, (store) => store.getAll());
  const email = technicianEmail.trim().toLowerCase();
  const owned = drafts.filter((draft) => draft.technicianEmail === email);
  const emptyDrafts = owned.filter((draft) => !hasInspectionProgress(draft.payload));
  await Promise.all(emptyDrafts.map((draft) => deleteInspectionDraft(email, draft.equipmentKey)));
  return owned.filter((draft) => hasInspectionProgress(draft.payload));
}

export async function queueInspection(payload: CreateInspection, technicianEmail: string) {
  if (!payload.clientSubmissionId) {
    throw new Error("L’identifiant de synchronisation de l’inspection est manquant.");
  }
  const record: StoredInspection = {
    key: payload.clientSubmissionId,
    technicianEmail: technicianEmail.trim().toLowerCase(),
    equipmentKey: payload.equipmentKey,
    payload,
    updatedAt: Date.now(),
  };
  await runRequest(OUTBOX_STORE, (store) => store.put(record));
}

export function syncQueuedInspections(technicianEmail: string) {
  if (!activeSync) {
    activeSync = syncTechnicianQueue(technicianEmail).finally(() => {
      activeSync = undefined;
    });
  }
  return activeSync;
}

async function syncTechnicianQueue(technicianEmail: string) {
  const queued = await runRequest<StoredInspection[]>(OUTBOX_STORE, (store) => store.getAll());
  const owned = queued.filter(
    (item) => item.technicianEmail === technicianEmail.trim().toLowerCase(),
  );
  let synced = 0;
  for (const item of owned) {
    try {
      await api.createInspection(item.payload);
      await runRequest(OUTBOX_STORE, (store) => store.delete(item.key));
      synced += 1;
    } catch (cause) {
      if (cause instanceof TypeError) break;
      throw cause;
    }
  }
  const remaining = await runRequest<StoredInspection[]>(OUTBOX_STORE, (store) => store.getAll());
  return {
    synced,
    remaining: remaining.filter(
      (item) => item.technicianEmail === technicianEmail.trim().toLowerCase(),
    ).length,
  };
}

export async function countTechnicianDrafts(technicianEmail: string) {
  const drafts = await listTechnicianDrafts(technicianEmail);
  const queued = await runRequest<StoredInspection[]>(OUTBOX_STORE, (store) => store.getAll());
  return {
    drafts: drafts.length,
    queued: queued.filter((item) => item.technicianEmail === technicianEmail.trim().toLowerCase())
      .length,
  };
}
