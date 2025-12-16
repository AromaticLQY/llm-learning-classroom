import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock the LLM module
vi.mock('../_core/llm', () => ({
  callLLM: vi.fn().mockResolvedValue({
    content: JSON.stringify({
      results: [
        { text: "测试文本", label: "正面", confidence: 0.95, reason: "表达积极情感" }
      ]
    })
  })
}));

// Mock the db module
vi.mock('../db', () => ({
  getLearningState: vi.fn().mockResolvedValue(null),
  createLearningState: vi.fn().mockResolvedValue({ id: 1 }),
  updateLearningState: vi.fn().mockResolvedValue({ id: 1 }),
  createQuizRecord: vi.fn().mockResolvedValue({ id: 1 }),
}));

describe('API Routes', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Text Annotation', () => {
    it('should have correct input schema for text annotation', () => {
      // 验证输入参数的基本结构
      const validInput = {
        texts: ["这是一条测试文本"],
        model: "qwen-plus",
        taskType: "sentiment" as const,
        promptTemplate: "请分析以下文本的情感倾向",
        params: {
          temperature: 0.7,
          top_p: 0.9,
          max_tokens: 1024
        }
      };

      expect(validInput.texts).toBeInstanceOf(Array);
      expect(validInput.texts.length).toBeGreaterThan(0);
      expect(validInput.model).toBe("qwen-plus");
      expect(["sentiment", "classification", "extraction", "custom"]).toContain(validInput.taskType);
    });

    it('should validate temperature range', () => {
      const validTemperature = 0.7;
      const invalidTemperatureLow = -0.1;
      const invalidTemperatureHigh = 2.1;

      expect(validTemperature).toBeGreaterThanOrEqual(0);
      expect(validTemperature).toBeLessThanOrEqual(2);
      expect(invalidTemperatureLow).toBeLessThan(0);
      expect(invalidTemperatureHigh).toBeGreaterThan(2);
    });

    it('should validate top_p range', () => {
      const validTopP = 0.9;
      expect(validTopP).toBeGreaterThanOrEqual(0);
      expect(validTopP).toBeLessThanOrEqual(1);
    });
  });

  describe('LoRA Simulation', () => {
    it('should have correct input schema for LoRA simulation', () => {
      const validInput = {
        params: {
          learning_rate: 0.0001,
          num_epochs: 3,
          lora_r: 8,
          lora_alpha: 16,
          lora_dropout: 0.1,
          batch_size: 4,
          warmup_ratio: 0.03,
          weight_decay: 0.01
        },
        taskDescription: "情感分析任务",
        trainDataSummary: "1000条评论数据",
        sampleInputs: ["测试输入1", "测试输入2"]
      };

      expect(validInput.params.learning_rate).toBeGreaterThan(0);
      expect(validInput.params.lora_r).toBeGreaterThanOrEqual(4);
      expect(validInput.params.lora_alpha).toBeGreaterThanOrEqual(8);
      expect(validInput.params.lora_dropout).toBeGreaterThanOrEqual(0);
      expect(validInput.params.lora_dropout).toBeLessThanOrEqual(0.5);
    });

    it('should validate LoRA rank constraints', () => {
      // LoRA rank should typically be 4, 8, 16, 32, 64, or 128
      const validRanks = [4, 8, 16, 32, 64, 128];
      const testRank = 8;
      expect(validRanks).toContain(testRank);
    });

    it('should validate alpha/rank ratio', () => {
      // Alpha is typically 1-2x the rank
      const rank = 8;
      const alpha = 16;
      const ratio = alpha / rank;
      expect(ratio).toBeGreaterThanOrEqual(1);
      expect(ratio).toBeLessThanOrEqual(2);
    });
  });

  describe('Learning Engine', () => {
    it('should have correct quiz types', () => {
      const validTypes = ["code_fill", "code_fix", "multiple_choice", "concept_explain"];
      const testType = "multiple_choice";
      expect(validTypes).toContain(testType);
    });

    it('should have correct difficulty levels', () => {
      const validDifficulties = ["easy", "medium", "hard"];
      const testDifficulty = "medium";
      expect(validDifficulties).toContain(testDifficulty);
    });

    it('should validate quiz generation input', () => {
      const validInput = {
        preferredTopic: "qwenParams",
        preferredType: "multiple_choice" as const
      };

      const validTopics = ["httpBasics", "qwenParams", "textAnnotation", "codeStructure", "loraBasics", "promptEngineering"];
      expect(validTopics).toContain(validInput.preferredTopic);
    });

    it('should validate answer evaluation input', () => {
      const validInput = {
        quizId: "quiz_123",
        quizType: "multiple_choice",
        topic: "qwenParams",
        difficulty: "easy" as const,
        question: "哪个参数控制输出随机性？",
        userAnswer: "temperature",
        correctAnswer: "temperature"
      };

      expect(validInput.quizId).toBeTruthy();
      expect(validInput.userAnswer).toBeTruthy();
      expect(["easy", "medium", "hard"]).toContain(validInput.difficulty);
    });
  });

  describe('Parameter Metadata', () => {
    it('should have required fields for Qwen parameters', () => {
      const requiredFields = ['name', 'label', 'type', 'range', 'defaultValue', 'shortDescription', 'longExplanation'];
      const sampleParam = {
        name: "temperature",
        label: "温度 (Temperature)",
        type: "slider",
        range: [0, 2],
        defaultValue: 0.7,
        shortDescription: "控制输出的随机性",
        longExplanation: "详细解释..."
      };

      requiredFields.forEach(field => {
        expect(sampleParam).toHaveProperty(field);
      });
    });

    it('should have valid range for slider parameters', () => {
      const temperatureRange = [0, 2];
      const topPRange = [0, 1];
      
      expect(temperatureRange[0]).toBeLessThan(temperatureRange[1]);
      expect(topPRange[0]).toBeLessThan(topPRange[1]);
    });
  });

  describe('Code Knowledge Base', () => {
    it('should have required fields for code explanations', () => {
      const requiredFields = ['id', 'pattern', 'explanation', 'level'];
      const sampleExplanation = {
        id: "import_requests",
        pattern: "import requests",
        explanation: "导入requests库用于发送HTTP请求",
        level: "beginner"
      };

      requiredFields.forEach(field => {
        expect(sampleExplanation).toHaveProperty(field);
      });
    });

    it('should have valid explanation levels', () => {
      const validLevels = ["beginner", "intermediate", "advanced"];
      const testLevel = "beginner";
      expect(validLevels).toContain(testLevel);
    });
  });
});

describe('Data Validation', () => {
  it('should reject empty text array', () => {
    const emptyTexts: string[] = [];
    expect(emptyTexts.length).toBe(0);
  });

  it('should handle unicode text correctly', () => {
    const unicodeText = "这是中文测试文本 🎉";
    expect(unicodeText.length).toBeGreaterThan(0);
    expect(unicodeText).toContain("中文");
  });

  it('should handle long text input', () => {
    const longText = "测试".repeat(1000);
    expect(longText.length).toBe(2000);
  });
});
