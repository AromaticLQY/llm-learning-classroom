import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, protectedProcedure, router } from "./_core/trpc";
import { z } from "zod";
import { ENV } from "./_core/env";
import { invokeLLM } from "./_core/llm";
import { 
  getLearningStateByUserId, 
  createLearningState, 
  updateLearningState,
  createQuizRecord,
  getQuizRecordsByUserId
} from "./db";

// ==========================================
// 代码知识库（本地缓存）
// ==========================================
const codeExplainKB: Record<string, { explanation: string; level: string; examples?: string[] }> = {
  // Python API 调用相关
  "import requests": {
    explanation: "导入 Python 的 requests 库，这是最流行的 HTTP 请求库。它让你可以轻松地发送 HTTP 请求（如 GET、POST）到 API 服务器。",
    level: "beginner",
    examples: ["import requests  # 导入后就可以使用 requests.get() 和 requests.post() 等方法"]
  },
  "import json": {
    explanation: "导入 Python 的 json 模块，用于处理 JSON 格式的数据。JSON 是 API 通信中最常用的数据格式，这个模块可以将 Python 字典转换为 JSON 字符串，或将 JSON 字符串解析为 Python 字典。",
    level: "beginner",
    examples: ["json.dumps({'key': 'value'})  # 转为 JSON 字符串", "json.loads('{\"key\": \"value\"}')  # 解析 JSON"]
  },
  "API_URL": {
    explanation: "API 端点 URL，指向 Qwen API 的聊天补全接口。'/v1/chat/completions' 是 OpenAI 兼容格式的标准路径，大多数 LLM API 都遵循这个规范。",
    level: "beginner"
  },
  "API_KEY": {
    explanation: "API 密钥，用于身份验证。这是你在阿里云控制台获取的密钥，用于证明你有权限调用 API。请妥善保管，不要泄露或提交到公开代码库。",
    level: "beginner"
  },
  "Authorization": {
    explanation: "HTTP 请求头中的授权字段。'Bearer' 是一种常见的认证方案，后面跟着你的 API 密钥。服务器会验证这个密钥来确认你的身份和权限。",
    level: "beginner"
  },
  "Content-Type": {
    explanation: "HTTP 请求头，告诉服务器请求体的数据格式。'application/json' 表示我们发送的是 JSON 格式的数据，这是 API 调用的标准格式。",
    level: "beginner"
  },
  "model": {
    explanation: "指定要使用的模型名称。'qwen-plus' 是通义千问的增强版模型，具有更好的理解和生成能力。其他可选模型包括 'qwen-turbo'（更快）和 'qwen-max'（最强）。",
    level: "beginner"
  },
  "messages": {
    explanation: "对话消息列表，是 Chat API 的核心参数。每条消息包含 'role'（角色）和 'content'（内容）。角色包括：'system'（系统指令）、'user'（用户输入）、'assistant'（AI 回复）。",
    level: "beginner"
  },
  "system": {
    explanation: "系统角色消息，用于设定 AI 的行为和身份。这是给模型的「人设」，会影响后续所有回复的风格和内容。好的系统提示词能显著提升输出质量。",
    level: "intermediate"
  },
  "user": {
    explanation: "用户角色消息，代表人类用户的输入。这是你想让 AI 处理或回答的实际内容。",
    level: "beginner"
  },
  "temperature": {
    explanation: "温度参数，控制输出的随机性（0-2）。值越低（如 0.1），输出越确定和保守；值越高（如 1.5），输出越多样和创造性。对于标注等需要一致性的任务，建议使用较低值（0.1-0.5）。",
    level: "intermediate"
  },
  "top_p": {
    explanation: "核采样参数（0-1），也叫 nucleus sampling。只从累计概率达到 top_p 的最可能词汇中采样。例如 top_p=0.9 表示只考虑概率最高的 90% 词汇。通常不需要同时调整 temperature 和 top_p。",
    level: "intermediate"
  },
  "max_tokens": {
    explanation: "最大生成 token 数，限制 AI 回复的长度。一个 token 约等于 0.75 个英文单词或 0.5 个中文字符。设置合适的值可以控制成本和响应时间。",
    level: "beginner"
  },
  "top_k": {
    explanation: "Top-K 采样参数，只从概率最高的 K 个词汇中采样。与 top_p 不同，它使用固定数量而非动态概率阈值。较小的 K 使输出更确定。",
    level: "advanced"
  },
  "repetition_penalty": {
    explanation: "重复惩罚参数（1-2），用于减少输出中的重复内容。值为 1 表示不惩罚，值越大越不倾向于重复已生成的内容。建议值：1.1-1.3。",
    level: "advanced"
  },
  "requests.post": {
    explanation: "发送 HTTP POST 请求。POST 方法用于向服务器提交数据，是调用 LLM API 的标准方式。参数包括 URL、请求头（headers）和请求体（json）。",
    level: "beginner"
  },
  "response.status_code": {
    explanation: "HTTP 响应状态码。200 表示成功，400 表示请求错误，401 表示认证失败，429 表示请求过于频繁，500 表示服务器错误。",
    level: "beginner"
  },
  "response.json()": {
    explanation: "将响应体解析为 JSON 对象。API 返回的数据通常是 JSON 格式，调用此方法后可以像操作 Python 字典一样访问数据。",
    level: "beginner"
  },
  "choices[0]": {
    explanation: "API 返回的生成结果数组。通常只有一个结果，所以取 choices[0]。如果设置了 n 参数大于 1，会返回多个结果供选择。",
    level: "intermediate"
  },
  "message.content": {
    explanation: "AI 生成的回复内容。这是你最终需要的文本结果，包含了模型对你输入的响应。",
    level: "beginner"
  },
  // JavaScript 相关
  "fetch": {
    explanation: "JavaScript 的原生 HTTP 请求方法，用于发送网络请求。它返回一个 Promise，需要用 await 或 .then() 处理异步结果。",
    level: "beginner"
  },
  "async/await": {
    explanation: "JavaScript 的异步编程语法。async 标记函数为异步函数，await 等待 Promise 完成。这让异步代码看起来像同步代码，更易读。",
    level: "intermediate"
  },
  "JSON.stringify": {
    explanation: "将 JavaScript 对象转换为 JSON 字符串。发送 API 请求时，需要将请求体对象转换为字符串格式。",
    level: "beginner"
  },
};

// 辅助函数：从LLM响应中提取文本内容
function extractTextContent(content: unknown): string {
  if (typeof content === 'string') {
    return content;
  }
  if (Array.isArray(content)) {
    return content
      .filter((item): item is { type: 'text'; text: string } => 
        typeof item === 'object' && item !== null && item.type === 'text'
      )
      .map(item => item.text)
      .join('');
  }
  return '';
}

// ==========================================
// Qwen 参数 Schema
// ==========================================
const qwenParamsSchema = z.object({
  temperature: z.number().min(0).max(2).optional(),
  top_p: z.number().min(0).max(1).optional(),
  top_k: z.number().int().min(1).max(100).optional(),
  max_tokens: z.number().int().min(1).max(8192).optional(),
  repetition_penalty: z.number().min(1).max(2).optional(),
  seed: z.number().nullable().optional(),
  stop: z.string().optional(),
  presence_penalty: z.number().min(-2).max(2).optional(),
  frequency_penalty: z.number().min(-2).max(2).optional(),
  n: z.number().min(1).max(5).optional(),
});

// ==========================================
// 文本标注路由
// ==========================================
const textRouter = router({
  available: publicProcedure.query(() => Boolean(ENV.forgeApiKey)),
  annotate: publicProcedure
    .input(z.object({
      texts: z.array(z.string().trim().min(1).max(8000)).min(1).max(20),
      model: z.literal("qwen-plus").default("qwen-plus"),
      params: qwenParamsSchema.optional(),
      taskType: z.enum(["sentiment", "classification", "extraction", "custom"]),
      promptTemplate: z.string(),
    }))
    .mutation(async ({ input }) => {
      const { texts, params, taskType, promptTemplate } = input;
      
      // 构建系统提示词
      const systemPrompt = `你是一个专业的文本标注助手。请严格按照JSON格式输出标注结果。
对于每条输入文本，输出格式必须是：
{"results": [{"text": "原文", "labels": ["标签1", "标签2"], "reason": "标注理由", "confidence": 0.95}]}

任务类型：${taskType}
${taskType === 'sentiment' ? '请分析文本的情感倾向（正面/负面/中性）' : ''}
${taskType === 'classification' ? '请对文本进行分类' : ''}
${taskType === 'extraction' ? '请从文本中抽取关键信息' : ''}

重要：只输出JSON，不要输出任何其他内容。`;

      // 构建用户提示词
      const userPrompt = promptTemplate.replace('{text}', () => texts.join('\n---\n'));
      
      const { max_tokens = 2048, ...sampling } = params ?? {};
      // 记录请求快照（用于生成示例代码）
      const requestSnapshot = {
        method: "POST",
        url: "/v1/chat/completions",
        headers: {
          "Authorization": "Bearer sk-***",
          "Content-Type": "application/json"
        },
        body: {
          model: input.model,
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt }
          ],
          ...sampling, max_tokens,
        },
        timestamp: Date.now(),
      };

      try {
        const response = await invokeLLM({
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt }
          ],
          model: input.model, sampling, maxTokens: max_tokens,
        });

        const content = extractTextContent(response.choices[0]?.message?.content);
        
        // 尝试解析JSON响应
        let results;
        try {
          // 尝试直接解析
          const parsed = JSON.parse(content);
          results = parsed.results || [parsed];
        } catch {
          // 如果解析失败，尝试提取JSON部分
          const jsonMatch = content.match(/\{[\s\S]*\}/);
          if (jsonMatch) {
            const parsed = JSON.parse(jsonMatch[0]);
            results = parsed.results || [parsed];
          } else {
            // 返回原始内容作为单个结果
            results = texts.map(text => ({
              originalText: text,
              labels: ["解析失败"],
              reason: content,
              confidence: 0
            }));
          }
        }

        if (!Array.isArray(results) || results.length !== texts.length) {
          throw new Error("标注数量与输入不符，请检查返回结构");
        }
        // 标准化结果格式
        const normalizedResults = results.map((r: Record<string, unknown>, i: number) => ({
          originalText: texts[i],
          labels: Array.isArray(r.labels) ? r.labels : [String(r.labels || r.label || "未知")],
          reason: String(r.reason || r.explanation || ""),
          confidence: typeof r.confidence === 'number' ? Math.max(0, Math.min(1, r.confidence)) : 0
        }));

        return {
          results: normalizedResults,
          requestSnapshot,
          usage: response.usage ? {
            promptTokens: response.usage.prompt_tokens,
            completionTokens: response.usage.completion_tokens,
            totalTokens: response.usage.total_tokens,
          } : undefined
        };
      } catch (error) {
        
        throw new Error(`标注失败: ${error instanceof Error ? error.message : '未知错误'}`);
      }
    }),
});

// ==========================================
// 代码讲解路由
// ==========================================
const codeRouter = router({
  // 获取代码行解释（优先本地知识库，否则动态生成）
  explainLine: publicProcedure
    .input(z.object({
      lineContent: z.string(),
      lineNumber: z.number(),
      context: z.string().optional(), // 周围代码上下文
      language: z.enum(["python", "javascript"]).default("python"),
    }))
    .mutation(async ({ input }) => {
      const { lineContent, lineNumber, context, language } = input;
      
      // 1. 首先检查本地知识库
      const trimmedLine = lineContent.trim();
      
      // 尝试匹配知识库中的关键词
      for (const [keyword, info] of Object.entries(codeExplainKB)) {
        if (trimmedLine.includes(keyword) || keyword.includes(trimmedLine.split('=')[0]?.trim() || '')) {
          return {
            source: "local" as const,
            lineNumber,
            lineContent: trimmedLine,
            explanation: info.explanation,
            level: info.level,
            examples: info.examples || [],
            relatedConcepts: [],
          };
        }
      }
      
      // 2. 本地知识库没有，使用 Qwen 动态生成
      const prompt = `请为以下 ${language === 'python' ? 'Python' : 'JavaScript'} 代码行提供详细解释，面向编程初学者：

代码行（第 ${lineNumber} 行）：
${trimmedLine}

${context ? `上下文代码：\n${context}` : ''}

请用 JSON 格式返回：
{
  "explanation": "详细解释这行代码的作用，面向初学者",
  "level": "beginner/intermediate/advanced",
  "examples": ["相关示例代码1", "相关示例代码2"],
  "relatedConcepts": ["相关概念1", "相关概念2"],
  "commonMistakes": ["常见错误1"],
  "tips": ["实用技巧"]
}`;

      try {
        const response = await invokeLLM({
          messages: [
            { role: "system", content: "你是一个专业的编程教师，擅长用简单易懂的语言解释代码。请只输出 JSON 格式。" },
            { role: "user", content: prompt }
          ],
          maxTokens: 800,
        });

        const content = extractTextContent(response.choices[0]?.message?.content);
        const jsonMatch = content.match(/\{[\s\S]*\}/);
        const result = JSON.parse(jsonMatch ? jsonMatch[0] : content);

        return {
          source: "llm" as const,
          lineNumber,
          lineContent: trimmedLine,
          explanation: result.explanation || "暂无解释",
          level: result.level || "beginner",
          examples: result.examples || [],
          relatedConcepts: result.relatedConcepts || [],
          commonMistakes: result.commonMistakes || [],
          tips: result.tips || [],
        };
      } catch (error) {
        console.error("Code explanation error:", error);
        return {
          source: "fallback" as const,
          lineNumber,
          lineContent: trimmedLine,
          explanation: `这行代码是 ${language} 程序的一部分。由于网络原因，暂时无法获取详细解释。`,
          level: "beginner",
          examples: [],
          relatedConcepts: [],
        };
      }
    }),

  // 批量获取代码解释
  explainCode: publicProcedure
    .input(z.object({
      code: z.string(),
      language: z.enum(["python", "javascript"]).default("python"),
    }))
    .mutation(async ({ input }) => {
      const { code, language } = input;
      const lines = code.split('\n');
      
      const explanations: Array<{
        lineNumber: number;
        lineContent: string;
        explanation: string;
        source: string;
      }> = [];

      // 为每行代码查找解释
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i].trim();
        if (!line || line.startsWith('#') || line.startsWith('//')) {
          continue; // 跳过空行和注释
        }

        // 检查本地知识库
        let found = false;
        for (const [keyword, info] of Object.entries(codeExplainKB)) {
          if (line.includes(keyword)) {
            explanations.push({
              lineNumber: i + 1,
              lineContent: line,
              explanation: info.explanation,
              source: "local",
            });
            found = true;
            break;
          }
        }

        if (!found) {
          explanations.push({
            lineNumber: i + 1,
            lineContent: line,
            explanation: `第 ${i + 1} 行代码，点击可获取详细解释`,
            source: "pending",
          });
        }
      }

      return { explanations, language };
    }),
});

// ==========================================
// LoRA 模拟路由
// ==========================================
const loraParamsSchema = z.object({
  learning_rate: z.number(),
  num_epochs: z.number().int().min(1).max(100),
  lora_r: z.number(),
  lora_alpha: z.number(),
  lora_dropout: z.number(),
  batch_size: z.number(),
  warmup_ratio: z.number(),
  weight_decay: z.number(),
});

const loraRouter = router({
  simulate: publicProcedure
    .input(z.object({
      params: loraParamsSchema,
      taskDescription: z.string(),
      trainDataSummary: z.string(),
      sampleInputs: z.array(z.string()),
    }))
    .mutation(async ({ input }) => {
      const { params, taskDescription, trainDataSummary, sampleInputs } = input;
      
      if (!ENV.forgeApiKey) return generateDefaultLoRAResult(params, sampleInputs);
      const prompt = `你是一个机器学习专家，请模拟一次 LoRA 微调训练过程。

任务描述：${taskDescription}
训练数据摘要：${trainDataSummary}

LoRA 超参数设置：
- 学习率 (learning_rate): ${params.learning_rate}
- 训练轮数 (num_epochs): ${params.num_epochs}
- LoRA 秩 (lora_r): ${params.lora_r}
- LoRA Alpha: ${params.lora_alpha}
- LoRA Dropout: ${params.lora_dropout}
- 批次大小 (batch_size): ${params.batch_size}
- 预热比例 (warmup_ratio): ${params.warmup_ratio}
- 权重衰减 (weight_decay): ${params.weight_decay}

请生成以下内容（JSON格式）：
1. trainingCurve: 训练曲线数据，每个epoch的loss和val_loss
2. metrics: 最终指标（finalLoss, finalValLoss, bestEpoch, totalTrainingTime, parameterCount）
3. beforeAfterExamples: 对于以下输入，模拟训练前后的输出对比
   输入样例：${JSON.stringify(sampleInputs)}
4. insights: 3-5条关于这次训练的洞察和建议
5. parameterAnalysis: 对当前参数设置的分析

请确保：
- 训练曲线要符合实际训练规律（loss逐渐下降，可能有波动）
- 根据参数设置合理推断训练效果
- 输出必须是有效的JSON格式`;

      try {
        const response = await invokeLLM({
          messages: [
            { role: "system", content: "你是一个专业的机器学习工程师，擅长解释和模拟模型训练过程。请只输出JSON格式的结果。" },
            { role: "user", content: prompt }
          ],
          maxTokens: 3000,
        });

        const content = extractTextContent(response.choices[0]?.message?.content);
        
        // 解析JSON
        let result;
        try {
          const jsonMatch = content.match(/\{[\s\S]*\}/);
          result = JSON.parse(jsonMatch ? jsonMatch[0] : content);
        } catch {
          // 生成默认模拟数据
          result = generateDefaultLoRAResult(params, sampleInputs);
        }

        return result;
      } catch (error) {
        console.error("LoRA simulation error:", error);
        // 返回默认模拟数据
        return generateDefaultLoRAResult(params, sampleInputs);
      }
    }),
});

// 生成默认的LoRA模拟结果
function generateDefaultLoRAResult(params: z.infer<typeof loraParamsSchema>, sampleInputs: string[]) {
  const epochs = params.num_epochs;
  const trainingCurve = [];
  let loss = 2.5;
  let valLoss = 2.8;
  
  for (let i = 1; i <= epochs; i++) {
    const decay = Math.exp(-0.3 * i);
    loss = 0.3 + 2.2 * decay + 0.04 * Math.sin(i);
    valLoss = 0.35 + 2.4 * decay + 0.04 * Math.cos(i) + 0.12 * Math.max(0, i - 4);
    trainingCurve.push({
      epoch: i,
      step: i * 100,
      loss: Number(loss.toFixed(4)),
      val_loss: Number(valLoss.toFixed(4)),
      learning_rate: params.learning_rate * (1 - params.warmup_ratio * (i / epochs))
    });
  }

  return {
    trainingCurve,
    metrics: {
      finalLoss: Number(loss.toFixed(4)),
      finalValLoss: Number(valLoss.toFixed(4)),
      bestEpoch: trainingCurve.reduce((best, point) => point.val_loss < best.val_loss ? point : best).epoch,
      totalTrainingTime: `${(epochs * 2.5).toFixed(1)} 分钟`,
      parameterCount: `${(params.lora_r * 768 * 2 / 1000000).toFixed(2)}M`
    },
    beforeAfterExamples: sampleInputs.map(input => ({
      input,
      beforeOutput: "未接入模型",
      afterOutput: "未执行训练",
      explanation: "请准备独立测试集，比较真实训练前后的输出。"
    })),
    insights: [
      "将轮数改为 8，观察训练损失继续下降时验证损失是否回升。",
      "比较最低验证损失与最后一轮，解释为什么两者可能不同。",
      "本地曲线来自固定公式，无法判断真实超参数的优劣。"
    ],
    parameterAnalysis: `本地演示共 ${epochs} 轮。轮数决定曲线长度，秩用于估算单个 768 维投影层的增量参数。损失值仅由轮次决定。`
  };
}

// ==========================================
// 学习引擎路由（增强版）
// ==========================================
const engineRouter = router({
  // 获取学习状态
  getState: protectedProcedure.query(async ({ ctx }) => {
    let state = await getLearningStateByUserId(ctx.user.id);
    if (!state) {
      state = await createLearningState(ctx.user.id);
    }
    
    // 获取最近的练习记录
    const recentRecords = await getQuizRecordsByUserId(ctx.user.id, 10);
    
    return {
      ...state,
      recentRecords,
    };
  }),

  // 生成练习题（增强版 - 根据学习状态动态生成）
  generateQuestion: protectedProcedure
    .input(z.object({
      topic: z.string().optional(),
      type: z.enum(["code_fill", "code_fix", "multiple_choice", "concept_explain"]).optional(),
      difficulty: z.enum(["easy", "medium", "hard"]).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      // 获取学习状态
      let state = await getLearningStateByUserId(ctx.user.id);
      if (!state) {
        state = await createLearningState(ctx.user.id);
      }

      const mastery = state.mastery;
      
      // 智能选择主题：优先选择掌握度最低的
      const weakestTopic = Object.entries(mastery)
        .sort(([, a], [, b]) => (a as number) - (b as number))[0][0];
      
      const topic = input.topic || weakestTopic;
      const quizType = input.type || "multiple_choice";
      
      // 根据掌握度动态调整难度
      const topicMastery = mastery[topic as keyof typeof mastery] || 0;
      let difficulty = input.difficulty;
      if (!difficulty) {
        if (topicMastery < 0.3) difficulty = "easy";
        else if (topicMastery < 0.7) difficulty = "medium";
        else difficulty = "hard";
      }

      // 主题映射到具体内容
      const topicPrompts: Record<string, string> = {
        httpBasics: "HTTP 请求基础、请求方法、请求头、状态码",
        qwenParams: "Qwen API 参数（temperature、top_p、max_tokens 等）",
        textAnnotation: "文本标注任务（情感分析、实体识别、分类）",
        codeStructure: "API 调用代码结构、Python/JavaScript 语法",
        loraBasics: "LoRA 微调原理、超参数设置",
        promptEngineering: "提示词工程、系统提示词设计",
      };

      const topicContent = topicPrompts[topic] || topic;

      const prompt = `作为一个专业的 AI 教学助手，请为学习者生成一道练习题。

学习者信息：
- 当前主题掌握度：${JSON.stringify(mastery)}
- 薄弱点：${state.weakPoints.join(', ') || '暂无'}
- 已完成练习数：${state.totalQuizzes}
- 正确率：${state.totalQuizzes > 0 ? ((state.correctAnswers / state.totalQuizzes) * 100).toFixed(1) : 0}%

题目要求：
- 主题：${topicContent}
- 类型：${quizType}
- 难度：${difficulty}

请生成 JSON 格式的题目：
{
  "id": "quiz_${Date.now()}",
  "type": "${quizType}",
  "topic": "${topic}",
  "difficulty": "${difficulty}",
  "question": "题目描述（清晰、具体）",
  "codeSnippet": "如果是代码题，这里放代码片段，否则为 null",
  "options": ${quizType === 'multiple_choice' ? '["选项A", "选项B", "选项C", "选项D"]' : 'null'},
  "hints": ["提示1", "提示2"],
  "correctAnswer": "正确答案",
  "explanation": "答案解析",
  "knowledgePoints": ["涉及的知识点1", "知识点2"]
}

题目设计原则：
1. 针对学习者的薄弱环节
2. 难度与掌握度匹配
3. 实用性强，与实际 API 调用场景相关
4. 解释清晰，有教育意义`;

      try {
        const response = await invokeLLM({
          messages: [
            { role: "system", content: "你是一个专业的编程教育专家，擅长设计有教育意义的练习题。请只输出 JSON 格式，确保 JSON 有效。" },
            { role: "user", content: prompt }
          ],
          maxTokens: 1500,
        });

        const content = extractTextContent(response.choices[0]?.message?.content);
        const jsonMatch = content.match(/\{[\s\S]*\}/);
        const quiz = JSON.parse(jsonMatch ? jsonMatch[0] : content);

        return {
          quiz: {
            ...quiz,
            id: quiz.id || `quiz_${Date.now()}`,
          },
          learningContext: {
            currentMastery: mastery,
            targetTopic: topic,
            suggestedDifficulty: difficulty,
          }
        };
      } catch (error) {
        console.error("Quiz generation error:", error);
        // 返回备用题目
        return {
          quiz: getDefaultQuiz(topic, quizType, difficulty || "medium"),
          learningContext: {
            currentMastery: mastery,
            targetTopic: topic,
            suggestedDifficulty: difficulty || "medium",
          }
        };
      }
    }),

  // 提交答案并评估（增强版）
  submitAnswer: protectedProcedure
    .input(z.object({
      quizId: z.string(),
      quizType: z.string(),
      topic: z.string(),
      difficulty: z.enum(["easy", "medium", "hard"]),
      question: z.string(),
      userAnswer: z.string(),
      correctAnswer: z.string().optional(),
      codeSnippet: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const { quizId, quizType, topic, difficulty, question, userAnswer, correctAnswer, codeSnippet } = input;

      // 使用 Qwen 评估答案
      const prompt = `请评估学习者的答案，给出详细反馈。

题目信息：
- 类型：${quizType}
- 主题：${topic}
- 难度：${difficulty}
- 题目：${question}
${codeSnippet ? `- 代码片段：\n${codeSnippet}` : ''}
- 参考答案：${correctAnswer || "需要你判断"}
- 学习者答案：${userAnswer}

请返回 JSON 格式的评估结果：
{
  "isCorrect": true/false,
  "score": 0-100,
  "feedback": "详细的反馈，解释为什么对或错",
  "correctAnswer": "正确答案",
  "explanation": "知识点详细讲解",
  "improvement": "改进建议",
  "relatedTopics": ["相关学习主题"],
  "encouragement": "鼓励的话"
}

评估原则：
1. 客观公正，但语气友善
2. 即使答错也要肯定努力
3. 给出具体的改进方向
4. 解释要通俗易懂`;

      let evaluation;
      try {
        const response = await invokeLLM({
          messages: [
            { role: "system", content: "你是一个友善的编程教师，擅长给出建设性的反馈。请只输出 JSON 格式。" },
            { role: "user", content: prompt }
          ],
          maxTokens: 1000,
        });

        const content = extractTextContent(response.choices[0]?.message?.content);
        const jsonMatch = content.match(/\{[\s\S]*\}/);
        evaluation = JSON.parse(jsonMatch ? jsonMatch[0] : content);
      } catch {
        // 简单判断
        const isCorrect = correctAnswer ? 
          userAnswer.toLowerCase().trim() === correctAnswer.toLowerCase().trim() ||
          userAnswer.toLowerCase().includes(correctAnswer.toLowerCase()) : 
          userAnswer.length > 5;
        
        evaluation = {
          isCorrect,
          score: isCorrect ? 100 : 30,
          feedback: isCorrect ? "回答正确！你对这个知识点掌握得很好。" : "答案不太对，让我们一起看看正确答案。",
          correctAnswer: correctAnswer || "请参考相关文档",
          explanation: "这道题考察的是对 LLM API 的理解。",
          improvement: isCorrect ? "继续保持，可以尝试更难的题目！" : "建议复习相关知识点后再试。",
          relatedTopics: [topic],
          encouragement: "每一次练习都是进步的机会！"
        };
      }

      // 计算掌握度更新
      const difficultyMultiplier = { easy: 0.5, medium: 1, hard: 1.5 };
      const baseDelta = evaluation.isCorrect ? 0.1 : -0.05;
      const masteryDelta = baseDelta * difficultyMultiplier[difficulty];
      
      const masteryUpdates: Record<string, number> = {};
      
      // 根据主题更新对应的掌握度
      const topicMapping: Record<string, string[]> = {
        httpBasics: ["http", "HTTP", "请求", "request", "状态码"],
        qwenParams: ["param", "参数", "temperature", "top_p", "max_tokens"],
        textAnnotation: ["标注", "annotation", "情感", "分类"],
        codeStructure: ["code", "代码", "Python", "JavaScript", "API调用"],
        loraBasics: ["lora", "LoRA", "微调", "fine-tune"],
        promptEngineering: ["prompt", "提示词", "system", "指令"],
      };

      for (const [key, keywords] of Object.entries(topicMapping)) {
        if (keywords.some(kw => topic.toLowerCase().includes(kw.toLowerCase()) || question.toLowerCase().includes(kw.toLowerCase()))) {
          masteryUpdates[key] = masteryDelta;
        }
      }
      
      if (Object.keys(masteryUpdates).length === 0) {
        masteryUpdates[topic] = masteryDelta;
      }

      // 更新学习状态
      const state = await getLearningStateByUserId(ctx.user.id);
      if (state) {
        const newMastery = { ...state.mastery };
        for (const [key, delta] of Object.entries(masteryUpdates)) {
          const k = key as keyof typeof newMastery;
          if (k in newMastery) {
            newMastery[k] = Math.max(0, Math.min(1, (newMastery[k] || 0) + delta));
          }
        }
        
        const newWeakPoints = evaluation.isCorrect 
          ? state.weakPoints.filter((p: string) => p !== topic)
          : Array.from(new Set([topic, ...state.weakPoints])).slice(0, 5);
        
        await updateLearningState(ctx.user.id, {
          mastery: newMastery,
          totalQuizzes: state.totalQuizzes + 1,
          correctAnswers: state.correctAnswers + (evaluation.isCorrect ? 1 : 0),
          lastQuizTime: Date.now(),
          recentTopics: [topic, ...state.recentTopics.slice(0, 4)],
          weakPoints: newWeakPoints as string[]
        });
      }

      // 记录练习
      await createQuizRecord({
        oderId: ctx.user.id,
        quizType,
        topic,
        difficulty,
        quizContent: { question, codeSnippet },
        userAnswer,
        isCorrect: evaluation.isCorrect ? 1 : 0,
        score: evaluation.score,
        feedback: evaluation.feedback,
      });

      return {
        ...evaluation,
        masteryUpdates,
        quizId,
      };
    }),

  // 获取学习建议
  getRecommendations: protectedProcedure.query(async ({ ctx }) => {
    const state = await getLearningStateByUserId(ctx.user.id);
    if (!state) {
      return {
        nextTopics: ["httpBasics", "qwenParams"],
        suggestedDifficulty: "easy",
        tips: ["开始你的学习之旅吧！建议从 HTTP 基础开始。"],
      };
    }

    const mastery = state.mastery;
    
    // 找出最薄弱的主题
    const sortedTopics = Object.entries(mastery)
      .sort(([, a], [, b]) => (a as number) - (b as number));
    
    const weakTopics = sortedTopics.slice(0, 3).map(([topic]) => topic);
    
    // 计算平均掌握度
    const avgMastery = Object.values(mastery).reduce((a, b) => a + b, 0) / Object.keys(mastery).length;
    
    let suggestedDifficulty: "easy" | "medium" | "hard";
    if (avgMastery < 0.3) suggestedDifficulty = "easy";
    else if (avgMastery < 0.7) suggestedDifficulty = "medium";
    else suggestedDifficulty = "hard";

    const tips = [];
    if (state.totalQuizzes === 0) {
      tips.push("开始你的第一道练习题吧！");
    } else {
      const accuracy = (state.correctAnswers / state.totalQuizzes * 100).toFixed(1);
      tips.push(`你的正确率是 ${accuracy}%，${Number(accuracy) >= 70 ? '继续保持！' : '多练习会更好！'}`);
    }
    
    if (weakTopics.length > 0) {
      const topicNames: Record<string, string> = {
        httpBasics: "HTTP 基础",
        qwenParams: "Qwen 参数",
        textAnnotation: "文本标注",
        codeStructure: "代码结构",
        loraBasics: "LoRA 微调",
        promptEngineering: "提示词工程",
      };
      tips.push(`建议重点学习：${weakTopics.map(t => topicNames[t] || t).join('、')}`);
    }

    return {
      nextTopics: weakTopics,
      suggestedDifficulty,
      tips,
      stats: {
        totalQuizzes: state.totalQuizzes,
        correctAnswers: state.correctAnswers,
        accuracy: state.totalQuizzes > 0 ? (state.correctAnswers / state.totalQuizzes * 100).toFixed(1) : "0",
        avgMastery: (avgMastery * 100).toFixed(1),
      }
    };
  }),
});

// 默认题目生成函数
function getDefaultQuiz(topic: string, type: string, difficulty: string) {
  const quizzes: Record<string, Record<string, unknown>> = {
    httpBasics: {
      id: `quiz_${Date.now()}`,
      type,
      topic,
      difficulty,
      question: "HTTP POST 请求中，Content-Type 头设置为什么值表示发送 JSON 数据？",
      options: ["text/plain", "application/json", "multipart/form-data", "application/xml"],
      hints: ["JSON 是 JavaScript Object Notation 的缩写"],
      correctAnswer: "application/json",
      explanation: "application/json 告诉服务器请求体是 JSON 格式的数据，这是调用 API 时最常用的格式。",
      knowledgePoints: ["HTTP 请求头", "Content-Type", "JSON 格式"]
    },
    qwenParams: {
      id: `quiz_${Date.now()}`,
      type,
      topic,
      difficulty,
      question: "在调用 Qwen API 时，哪个参数用于控制输出的随机性？值越高输出越随机。",
      options: ["max_tokens", "temperature", "top_k", "model"],
      hints: ["这个参数的名字和'温度'有关"],
      correctAnswer: "temperature",
      explanation: "temperature 参数控制输出的随机性，范围 0-2。值越低输出越确定，值越高输出越多样。",
      knowledgePoints: ["temperature 参数", "采样策略", "输出控制"]
    },
    textAnnotation: {
      id: `quiz_${Date.now()}`,
      type,
      topic,
      difficulty,
      question: "使用 LLM 进行情感分析时，以下哪种做法最能提高标注一致性？",
      options: ["使用高 temperature 值", "使用低 temperature 值", "不设置系统提示词", "使用随机种子"],
      hints: ["一致性意味着相同输入应该得到相同输出"],
      correctAnswer: "使用低 temperature 值",
      explanation: "低 temperature 值（如 0.1-0.3）会让模型输出更确定，减少随机性，从而提高标注的一致性。",
      knowledgePoints: ["情感分析", "标注一致性", "temperature 调优"]
    },
    codeStructure: {
      id: `quiz_${Date.now()}`,
      type,
      topic,
      difficulty,
      question: "在 Python 中调用 API 后，如何获取响应的 JSON 数据？",
      codeSnippet: "response = requests.post(url, headers=headers, json=payload)\n# 如何获取 JSON 数据？",
      options: ["response.text", "response.json()", "response.content", "response.data"],
      hints: ["requests 库提供了专门的方法来解析 JSON"],
      correctAnswer: "response.json()",
      explanation: "response.json() 方法会自动将响应体解析为 Python 字典，方便后续处理。",
      knowledgePoints: ["requests 库", "JSON 解析", "响应处理"]
    },
    loraBasics: {
      id: `quiz_${Date.now()}`,
      type,
      topic,
      difficulty,
      question: "LoRA 微调中，参数 'r'（秩）的作用是什么？",
      options: ["控制学习率", "控制低秩矩阵的维度", "控制训练轮数", "控制批次大小"],
      hints: ["LoRA 的全称是 Low-Rank Adaptation"],
      correctAnswer: "控制低秩矩阵的维度",
      explanation: "LoRA 中的 r 参数决定了低秩分解矩阵的秩，r 越大模型表达能力越强，但参数量也越多。",
      knowledgePoints: ["LoRA 原理", "低秩分解", "参数效率"]
    },
    promptEngineering: {
      id: `quiz_${Date.now()}`,
      type,
      topic,
      difficulty,
      question: "在设计系统提示词（system prompt）时，以下哪种做法最有效？",
      options: ["尽量简短", "明确角色和任务要求", "使用复杂的专业术语", "不需要系统提示词"],
      hints: ["好的系统提示词应该让模型清楚知道自己要做什么"],
      correctAnswer: "明确角色和任务要求",
      explanation: "好的系统提示词应该明确定义 AI 的角色、任务目标、输出格式等，这样能显著提升输出质量。",
      knowledgePoints: ["系统提示词", "角色设定", "任务定义"]
    },
  };

  return quizzes[topic] || quizzes.qwenParams;
}

// ==========================================
// 主路由
// ==========================================
export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),
  text: textRouter,
  code: codeRouter,
  lora: loraRouter,
  engine: engineRouter,
});

export type AppRouter = typeof appRouter;
