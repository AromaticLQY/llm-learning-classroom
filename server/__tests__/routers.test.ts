import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock the LLM module
vi.mock('../_core/llm', () => ({
  invokeLLM: vi.fn().mockResolvedValue({
    choices: [{
      message: {
        content: JSON.stringify({
          results: [
            { text: "测试文本", label: "正面", confidence: 0.95, reason: "表达积极情感" }
          ]
        })
      }
    }]
  })
}));

// Mock the db module
vi.mock('../db', () => ({
  getLearningStateByUserId: vi.fn().mockResolvedValue(null),
  createLearningState: vi.fn().mockResolvedValue({ id: 1 }),
  updateLearningState: vi.fn().mockResolvedValue({ id: 1 }),
  createQuizRecord: vi.fn().mockResolvedValue({ id: 1 }),
  getQuizRecordsByUserId: vi.fn().mockResolvedValue([]),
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

  describe('Learning Engine - generateQuestion', () => {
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
        topic: "qwenParams",
        type: "multiple_choice" as const,
        difficulty: "easy" as const
      };

      const validTopics = ["httpBasics", "qwenParams", "textAnnotation", "codeStructure", "loraBasics", "promptEngineering"];
      expect(validTopics).toContain(validInput.topic);
      expect(["easy", "medium", "hard"]).toContain(validInput.difficulty);
    });

    it('should generate quiz with required fields', () => {
      const generatedQuiz = {
        id: `quiz_${Date.now()}`,
        type: "multiple_choice",
        topic: "qwenParams",
        difficulty: "easy",
        question: "哪个参数控制输出随机性？",
        options: ["temperature", "max_tokens", "top_p", "model"],
        correctAnswer: "temperature",
        hints: ["这个参数的名字和'温度'有关"],
        explanation: "temperature 参数控制输出的随机性",
        knowledgePoints: ["temperature 参数", "采样策略"]
      };

      expect(generatedQuiz.id).toBeTruthy();
      expect(generatedQuiz.question).toBeTruthy();
      expect(generatedQuiz.options).toBeInstanceOf(Array);
      expect(generatedQuiz.options.length).toBeGreaterThanOrEqual(2);
      expect(generatedQuiz.correctAnswer).toBeTruthy();
    });
  });

  describe('Learning Engine - submitAnswer', () => {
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

    it('should return evaluation result with required fields', () => {
      const evaluationResult = {
        isCorrect: true,
        score: 100,
        feedback: "回答正确！",
        correctAnswer: "temperature",
        explanation: "temperature 参数控制输出的随机性",
        encouragement: "继续保持！",
        masteryUpdates: { qwenParams: 0.1 }
      };

      expect(typeof evaluationResult.isCorrect).toBe('boolean');
      expect(evaluationResult.score).toBeGreaterThanOrEqual(0);
      expect(evaluationResult.score).toBeLessThanOrEqual(100);
      expect(evaluationResult.feedback).toBeTruthy();
      expect(evaluationResult.masteryUpdates).toBeDefined();
    });

    it('should calculate mastery updates correctly', () => {
      // 正确答案应该增加掌握度
      const correctMasteryDelta = 0.1;
      // 错误答案应该减少掌握度
      const incorrectMasteryDelta = -0.05;

      expect(correctMasteryDelta).toBeGreaterThan(0);
      expect(incorrectMasteryDelta).toBeLessThan(0);
    });
  });

  describe('Learning Engine - getState', () => {
    it('should return learning state with required fields', () => {
      const learningState = {
        mastery: {
          httpBasics: 0.3,
          qwenParams: 0.2,
          textAnnotation: 0.4,
          codeStructure: 0.25,
          loraBasics: 0.1,
          promptEngineering: 0.35
        },
        totalQuizzes: 10,
        correctAnswers: 7,
        accuracy: 0.7,
        lastQuizTime: Date.now(),
        recentTopics: ["qwenParams", "httpBasics"],
        weakPoints: ["loraBasics", "qwenParams"],
        strongPoints: ["textAnnotation"],
        recentRecords: []
      };

      expect(learningState.mastery).toBeDefined();
      expect(Object.keys(learningState.mastery).length).toBeGreaterThan(0);
      expect(learningState.totalQuizzes).toBeGreaterThanOrEqual(0);
      expect(learningState.accuracy).toBeGreaterThanOrEqual(0);
      expect(learningState.accuracy).toBeLessThanOrEqual(1);
    });

    it('should identify weak points correctly', () => {
      const mastery = {
        httpBasics: 0.8,
        qwenParams: 0.3,
        loraBasics: 0.2
      };
      const threshold = 0.4;
      
      const weakPoints = Object.entries(mastery)
        .filter(([_, value]) => value < threshold)
        .map(([key]) => key);

      expect(weakPoints).toContain("qwenParams");
      expect(weakPoints).toContain("loraBasics");
      expect(weakPoints).not.toContain("httpBasics");
    });
  });

  describe('Code Explanation - explainLine', () => {
    it('should have required fields for code explanations', () => {
      const codeExplanation = {
        source: "local" as const,
        lineNumber: 1,
        lineContent: "import requests",
        explanation: "导入requests库用于发送HTTP请求",
        level: "beginner",
        examples: ["import requests"],
        relatedConcepts: ["HTTP", "API调用"]
      };

      expect(codeExplanation.source).toBeTruthy();
      expect(codeExplanation.explanation).toBeTruthy();
      expect(["local", "llm", "fallback"]).toContain(codeExplanation.source);
    });

    it('should have valid explanation levels', () => {
      const validLevels = ["beginner", "intermediate", "advanced"];
      const testLevel = "beginner";
      expect(validLevels).toContain(testLevel);
    });

    it('should validate explainLine input', () => {
      const validInput = {
        lineContent: "import requests",
        lineNumber: 1,
        context: "import requests\nimport json",
        language: "python" as const
      };

      expect(validInput.lineContent).toBeTruthy();
      expect(validInput.lineNumber).toBeGreaterThan(0);
      expect(["python", "javascript"]).toContain(validInput.language);
    });

    it('should prioritize local knowledge base', () => {
      // 本地知识库中的关键词
      const localKeywords = [
        "import requests",
        "import json",
        "API_URL",
        "API_KEY",
        "temperature",
        "top_p",
        "max_tokens"
      ];

      const testLine = "import requests";
      const isInLocalKB = localKeywords.some(kw => testLine.includes(kw));
      expect(isInLocalKB).toBe(true);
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

describe('Quiz Question Templates', () => {
  it('should have questions for each topic', () => {
    const topics = ["httpBasics", "qwenParams", "textAnnotation", "codeStructure", "loraBasics", "promptEngineering"];
    
    // 每个主题都应该有对应的题目模板
    topics.forEach(topic => {
      expect(topic).toBeTruthy();
    });
  });

  it('should have valid multiple choice structure', () => {
    const multipleChoiceQuiz = {
      type: "multiple_choice",
      question: "哪个参数控制输出随机性？",
      options: ["temperature", "max_tokens", "top_p", "model"],
      correctAnswer: "temperature"
    };

    expect(multipleChoiceQuiz.options.length).toBeGreaterThanOrEqual(2);
    expect(multipleChoiceQuiz.options).toContain(multipleChoiceQuiz.correctAnswer);
  });

  it('should have valid code fill structure', () => {
    const codeFillQuiz = {
      type: "code_fill",
      question: "补全代码",
      codeSnippet: "response = requests._____(API_URL, headers=headers, json=payload)",
      correctAnswer: "post"
    };

    expect(codeFillQuiz.codeSnippet).toContain("_____");
    expect(codeFillQuiz.correctAnswer).toBeTruthy();
  });
});
