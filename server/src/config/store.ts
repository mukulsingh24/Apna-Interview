import { Timestamp } from "firebase-admin/firestore";
import { adminDb } from "./firebaseAdmin.js";

type Direction = "asc" | "desc";
type Where = Record<string, unknown>;
type Order = Record<string, Direction>;
type StoredRecord = Record<string, unknown> & { id?: number; createdAt?: Date };

const collectionNames = {
  profile: "profiles",
  resumeAnalysis: "resumeAnalyses",
  jobMatchAnalysis: "jobMatchAnalyses",
  interviewSession: "interviewSessions",
} as const;

type CollectionName = keyof typeof collectionNames;

const normalize = (value: unknown): unknown => {
  if (value instanceof Timestamp) return value.toDate();
  if (Array.isArray(value)) return value.map(normalize);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value as Record<string, unknown>).map(([key, item]) => [key, normalize(item)]));
  }
  return value;
};

const hydrate = (data: Record<string, unknown>) => normalize(data) as StoredRecord;

const firstOrder = (orderBy?: Order) => {
  const entry = orderBy && Object.entries(orderBy)[0];
  return entry ? { field: entry[0], direction: entry[1] } : undefined;
};

const applyWhere = (query: FirebaseFirestore.Query, where?: Where) => {
  let next = query;
  for (const [field, value] of Object.entries(where ?? {})) {
    next = next.where(field, "==", value);
  }
  return next;
};

const nextNumericId = async (collection: string) => {
  const counter = adminDb.collection("_counters").doc(collection);
  return adminDb.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(counter);
    const current = Number(snapshot.data()?.value ?? 0);
    const next = current + 1;
    transaction.set(counter, { value: next }, { merge: true });
    return next;
  });
};

const model = (name: CollectionName) => {
  const collection = adminDb.collection(collectionNames[name]);
  const isProfile = name === "profile";

  return {
    async create({ data }: { data: StoredRecord }) {
      const createdAt = new Date();
      if (isProfile) {
        const firebaseUid = String(data.firebaseUid);
        const record = { ...data, createdAt, updatedAt: createdAt };
        await collection.doc(firebaseUid).set(record);
        return record;
      }

      const id = await nextNumericId(collectionNames[name]);
      const record = { ...data, id, createdAt };
      await collection.doc(String(id)).set(record);
      return record;
    },

    async findUnique({ where }: { where: Where }) {
      if (isProfile && typeof where.firebaseUid === "string") {
        const snapshot = await collection.doc(where.firebaseUid).get();
        return snapshot.exists ? hydrate(snapshot.data() ?? {}) : null;
      }
      return this.findFirst({ where });
    },

    async findFirst({ where, orderBy }: { where?: Where; orderBy?: Order }) {
      const records = await this.findMany({ where, orderBy, take: 1 });
      return records[0] ?? null;
    },

    async findMany({ where, orderBy, take }: { where?: Where; orderBy?: Order; take?: number } = {}) {
      let query = applyWhere(collection, where);
      const order = firstOrder(orderBy);
      if (order) query = query.orderBy(order.field, order.direction);
      if (take) query = query.limit(take);
      const snapshot = await query.get();
      return snapshot.docs.map((document) => hydrate(document.data()));
    },

    async upsert({ where, update, create }: { where: Where; update: StoredRecord; create: StoredRecord }) {
      const existing = await this.findUnique({ where });
      if (!existing) return this.create({ data: create });

      const firebaseUid = String(where.firebaseUid);
      const record = { ...existing, ...update, updatedAt: new Date() };
      await collection.doc(firebaseUid).set(record, { merge: true });
      return record;
    },

    async update({ where, data }: { where: Where; data: StoredRecord }) {
      const existing = await this.findFirst({ where });
      if (!existing) throw new Error(`${name} record not found.`);
      const documentId = isProfile ? String(existing.firebaseUid) : String(existing.id);
      const record = { ...existing, ...data, updatedAt: new Date() };
      await collection.doc(documentId).set(record, { merge: true });
      return record;
    },
  };
};

const store = {
  profile: model("profile"),
  resumeAnalysis: model("resumeAnalysis"),
  jobMatchAnalysis: model("jobMatchAnalysis"),
  interviewSession: model("interviewSession"),
};

export const verifyDatabaseConnection = async () => {
  await adminDb.collection("_health").limit(1).get();
};

export default store;
