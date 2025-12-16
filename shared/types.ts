/**
 * Unified type exports
 * Import shared types from this single entry point.
 */

export type * from "../drizzle/schema";
export * from "./_core/errors";

// ==========================================
// Qwen 参数相关类型
// ==========================================

/** 参数示例 */
export interface ParamExample {
  value: number | string | null;
  description: string;
}

/** 单个参数的元数据 */
export interface QwenParamMeta {
  name: string;
  label: string;
  group: 'common' | 'advanced';
  type: 'slider' | 'number' | 'text' | 'switch';
  range: [number, number] | null;
  step: number | null;
  defaultValue: number | string | null;
  shortDescription: string;
  longExplanation: string;
  examples: ParamExample[];
}

/** 参数分组信息 */
export interface ParamGroup {
  label: string;
  description: string;
  defaultExpanded: boolean;
}

/** 完整的参数元数据系统 */
export interface QwenParamsMetadata {
  parameters: QwenParamMeta[];
  groups: Record<string, ParamGroup>;
}

/** 用户设置的 Qwen 参数值 */
export interface QwenParams {
  temperature?: number;
  top_p?: number;
  top_k?: number;
  max_tokens?: number;
  repetition_penalty?: number;
  seed?: number | null;
  stop?: string;
  presence_penalty?: number;
  frequency_penalty?: number;
  n?: number;
}

// ==========================================
// 代码知识库相关类型
// ==========================================

/** 代码片段解释 */
export interface CodeSnippetExplanation {
  short: string;
  long: string;
}

/** 代码行映射 */
export interface CodeLineMapping {
  code: string;
  snippetId: string | null;
}

/** 代码模板 */
export interface CodeTemplate {
  name: string;
  description: string;
  lines: CodeLineMapping[];
}

/** 完整的代码知识库 */
export interface CodeSnippetsKB {
  snippets: Record<string, CodeSnippetExplanation>;
  templates: Record<string, CodeTemplate>;
}

// ==========================================
// 文本标注相关类型
// ==========================================

/** 标注任务类型 */
export type AnnotationTaskType = 'sentiment' | 'classification' | 'extraction' | 'custom';

/** 单条文本的标注结果 */
export interface AnnotationResult {
  originalText: string;
  labels: string[];
  reason: string;
  confidence?: number;
}

/** 标注请求 */
export interface AnnotateRequest {
  texts: string[];
  model: string;
  params: QwenParams;
  taskType: AnnotationTaskType;
  promptTemplate: string;
  userApiKey?: string;
}

/** 请求快照（用于生成示例代码） */
export interface RequestSnapshot {
  method: string;
  url: string;
  headers: Record<string, string>;
  body: Record<string, unknown>;
  timestamp: number;
}

/** 标注响应 */
export interface AnnotateResponse {
  results: AnnotationResult[];
  requestSnapshot: RequestSnapshot;
  usage?: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
}

// ==========================================
// LoRA 模拟相关类型
// ==========================================

/** LoRA 参数 */
export interface LoRAParams {
  learning_rate: number;
  num_epochs: number;
  lora_r: number;
  lora_alpha: number;
  lora_dropout: number;
  batch_size: number;
  warmup_ratio: number;
  weight_decay: number;
}

/** 训练曲线数据点 */
export interface TrainingDataPoint {
  epoch: number;
  step: number;
  loss: number;
  val_loss?: number;
  learning_rate?: number;
}

/** 训练前后对比样例 */
export interface BeforeAfterExample {
  input: string;
  beforeOutput: string;
  afterOutput: string;
  explanation: string;
}

/** LoRA 模拟请求 */
export interface LoRASimulateRequest {
  params: LoRAParams;
  taskDescription: string;
  trainDataSummary: string;
  sampleInputs: string[];
  userApiKey?: string;
}

/** LoRA 模拟响应 */
export interface LoRASimulateResponse {
  trainingCurve: TrainingDataPoint[];
  metrics: {
    finalLoss: number;
    finalValLoss: number;
    bestEpoch: number;
    totalTrainingTime: string;
    parameterCount: string;
  };
  beforeAfterExamples: BeforeAfterExample[];
  insights: string[];
  parameterAnalysis: string;
}

// ==========================================
// 学习引擎相关类型
// ==========================================

/** 知识点掌握度 */
export interface KnowledgeMastery {
  httpBasics: number;        // HTTP 调用基础
  qwenParams: number;        // Qwen 参数理解
  textAnnotation: number;    // 文本标注流程
  codeStructure: number;     // 代码结构理解
  loraBasics: number;        // LoRA 基础概念
  promptEngineering: number; // 提示词工程
}

/** 学习状态 */
export interface LearningState {
  oderId: string;
  mastery: KnowledgeMastery;
  totalQuizzes: number;
  correctAnswers: number;
  lastQuizTime: number | null;
  recentTopics: string[];
  weakPoints: string[];
}

/** 练习题类型 */
export type QuizType = 'code_fill' | 'code_fix' | 'multiple_choice' | 'concept_explain';

/** 练习题 */
export interface Quiz {
  id: string;
  type: QuizType;
  topic: string;
  difficulty: 'easy' | 'medium' | 'hard';
  question: string;
  codeSnippet?: string;
  options?: string[];
  hints?: string[];
}

/** 出题请求 */
export interface GenerateQuizRequest {
  preferredTopic?: string;
  preferredType?: QuizType;
  userApiKey?: string;
}

/** 出题响应 */
export interface GenerateQuizResponse {
  quiz: Quiz;
  targetKnowledge: string;
  expectedDifficulty: string;
}

/** 答案评估请求 */
export interface EvaluateAnswerRequest {
  quiz: Quiz;
  userAnswer: string;
  userApiKey?: string;
}

/** 答案评估响应 */
export interface EvaluateAnswerResponse {
  isCorrect: boolean;
  score: number;           // 0-100
  feedback: string;
  correctAnswer: string;
  explanation: string;
  masteryUpdates: Partial<KnowledgeMastery>;
  encouragement: string;
}

/** API Key 状态 */
export interface ApiKeyStatus {
  hasUserKey: boolean;
  hasEnvKey: boolean;
  activeSource: 'user' | 'env' | 'none';
  maskedKey?: string;
}
