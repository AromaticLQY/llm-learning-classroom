import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { InsertUser, users, learningStates, quizRecords, InsertLearningState, InsertQuizRecord } from "../drizzle/schema";
import { ENV } from './_core/env';

let _db: ReturnType<typeof drizzle> | null = null;

// Lazily create the drizzle instance so local tooling can run without a DB.
export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }

  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot upsert user: database not available");
    return;
  }

  try {
    const values: InsertUser = {
      openId: user.openId,
    };
    const updateSet: Record<string, unknown> = {};

    const textFields = ["name", "email", "loginMethod"] as const;
    type TextField = (typeof textFields)[number];

    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };

    textFields.forEach(assignNullable);

    if (user.lastSignedIn !== undefined) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    if (user.role !== undefined) {
      values.role = user.role;
      updateSet.role = user.role;
    } else if (user.openId === ENV.ownerOpenId) {
      values.role = 'admin';
      updateSet.role = 'admin';
    }

    if (!values.lastSignedIn) {
      values.lastSignedIn = new Date();
    }

    if (Object.keys(updateSet).length === 0) {
      updateSet.lastSignedIn = new Date();
    }

    await db.insert(users).values(values).onDuplicateKeyUpdate({
      set: updateSet,
    });
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user: database not available");
    return undefined;
  }

  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);

  return result.length > 0 ? result[0] : undefined;
}

// ==========================================
// 学习状态相关操作
// ==========================================

const defaultMastery = {
  httpBasics: 0,
  qwenParams: 0,
  textAnnotation: 0,
  codeStructure: 0,
  loraBasics: 0,
  promptEngineering: 0,
};

export async function getLearningStateByUserId(userId: number) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get learning state: database not available");
    return null;
  }

  const result = await db.select().from(learningStates).where(eq(learningStates.userId, userId)).limit(1);
  return result.length > 0 ? result[0] : null;
}

export async function createLearningState(userId: number) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot create learning state: database not available");
    return {
      id: 0,
      oderId: String(userId),
      userId,
      mastery: defaultMastery,
      totalQuizzes: 0,
      correctAnswers: 0,
      lastQuizTime: null,
      recentTopics: [] as string[],
      weakPoints: [] as string[],
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  }

  const newState: InsertLearningState = {
    userId,
    mastery: defaultMastery,
    totalQuizzes: 0,
    correctAnswers: 0,
    lastQuizTime: null,
    recentTopics: [],
    weakPoints: [],
  };

  await db.insert(learningStates).values(newState);
  
  const result = await db.select().from(learningStates).where(eq(learningStates.userId, userId)).limit(1);
  return result[0];
}

export async function updateLearningState(
  userId: number, 
  updates: Partial<{
    mastery: typeof defaultMastery;
    totalQuizzes: number;
    correctAnswers: number;
    lastQuizTime: number | null;
    recentTopics: string[];
    weakPoints: string[];
  }>
) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot update learning state: database not available");
    return;
  }

  await db.update(learningStates)
    .set(updates)
    .where(eq(learningStates.userId, userId));
}

// ==========================================
// 练习记录相关操作
// ==========================================

export async function createQuizRecord(record: {
  oderId: number;
  quizType: string;
  topic: string;
  difficulty: "easy" | "medium" | "hard";
  quizContent: Record<string, unknown>;
  userAnswer: string;
  isCorrect: number;
  score: number;
  feedback?: string;
}) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot create quiz record: database not available");
    return;
  }

  const newRecord: InsertQuizRecord = {
    userId: record.oderId,
    quizType: record.quizType,
    topic: record.topic,
    difficulty: record.difficulty,
    quizContent: record.quizContent,
    userAnswer: record.userAnswer,
    isCorrect: record.isCorrect,
    score: record.score,
    feedback: record.feedback || null,
  };

  await db.insert(quizRecords).values(newRecord);
}

export async function getQuizRecordsByUserId(userId: number, limit = 20) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get quiz records: database not available");
    return [];
  }

  const result = await db.select()
    .from(quizRecords)
    .where(eq(quizRecords.userId, userId))
    .orderBy(quizRecords.createdAt)
    .limit(limit);
  
  return result;
}
