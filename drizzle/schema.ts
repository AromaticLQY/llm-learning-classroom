import { int, mysqlEnum, mysqlTable, text, timestamp, varchar, json, bigint } from "drizzle-orm/mysql-core";

/**
 * Core user table backing auth flow.
 * Extend this file with additional tables as your product grows.
 * Columns use camelCase to match both database fields and generated types.
 */
export const users = mysqlTable("users", {
  /**
   * Surrogate primary key. Auto-incremented numeric value managed by the database.
   * Use this for relations between tables.
   */
  id: int("id").autoincrement().primaryKey(),
  /** Manus OAuth identifier (openId) returned from the OAuth callback. Unique per user. */
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

/**
 * 学习状态表 - 存储用户的学习进度和知识掌握度
 * 注意：JSON字段的默认值在应用层处理，因为TiDB不支持JSON默认值
 */
export const learningStates = mysqlTable("learning_states", {
  id: int("id").autoincrement().primaryKey(),
  /** 关联用户ID */
  userId: int("userId").notNull().references(() => users.id),
  /** 知识点掌握度 (JSON格式存储) */
  mastery: json("mastery").$type<{
    httpBasics: number;
    qwenParams: number;
    textAnnotation: number;
    codeStructure: number;
    loraBasics: number;
    promptEngineering: number;
  }>().notNull(),
  /** 总练习题数 */
  totalQuizzes: int("totalQuizzes").notNull().default(0),
  /** 正确答案数 */
  correctAnswers: int("correctAnswers").notNull().default(0),
  /** 最后练习时间 (Unix timestamp) */
  lastQuizTime: bigint("lastQuizTime", { mode: "number" }),
  /** 最近学习的主题 */
  recentTopics: json("recentTopics").$type<string[]>().notNull(),
  /** 薄弱知识点 */
  weakPoints: json("weakPoints").$type<string[]>().notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type LearningStateRecord = typeof learningStates.$inferSelect;
export type InsertLearningState = typeof learningStates.$inferInsert;

/**
 * 练习记录表 - 存储用户的练习历史
 */
export const quizRecords = mysqlTable("quiz_records", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull().references(() => users.id),
  /** 题目类型 */
  quizType: varchar("quizType", { length: 32 }).notNull(),
  /** 题目主题 */
  topic: varchar("topic", { length: 128 }).notNull(),
  /** 难度 */
  difficulty: mysqlEnum("difficulty", ["easy", "medium", "hard"]).notNull(),
  /** 题目内容 (JSON) */
  quizContent: json("quizContent").$type<Record<string, unknown>>().notNull(),
  /** 用户答案 */
  userAnswer: text("userAnswer").notNull(),
  /** 是否正确 */
  isCorrect: int("isCorrect").notNull(),
  /** 得分 0-100 */
  score: int("score").notNull(),
  /** AI反馈 */
  feedback: text("feedback"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type QuizRecord = typeof quizRecords.$inferSelect;
export type InsertQuizRecord = typeof quizRecords.$inferInsert;
