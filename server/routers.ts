import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, protectedProcedure, router } from "./_core/trpc";
import { z } from "zod";
import { invokeLLM } from "./_core/llm";
import { 
  getLearningStateByUserId, 
  createLearningState, 
  updateLearningState,
  createQuizRecord 
} from "./db";

// ==========================================
// Qwen 参数 Schema
// ==========================================
const qwenParamsSchema = z.object({
  temperature: z.number().min(0).max(2).optional(),
  top_p: z.number().min(0).max(1).optional(),
  top_k: z.number().min(1).max(100).optional(),
  max_tokens: z.number().min(1).max(8192).optional(),
  repetition_penalty: z.number().min(1).max(2).optional(),
  seed: z.number().nullable().optional(),
  stop: z.string().optional(),
  presence_penalty: z.number().min(-2).max(2).optional(),
  frequency_penalty: z.number().min(-2).max(2).optional(),
  n: z.number().min(1).max(5).optional(),
});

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
// 文本标注路由
// ==========================================
const textRouter = router({
  annotate: publicProcedure
    .input(z.object({
      texts: z.array(z.string()).min(1).max(20),
      model: z.string().default("qwen-plus"),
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
      const userPrompt = promptTemplate.replace('{text}', texts.join('\n---\n'));
      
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
          ...(params || {}),
        },
        timestamp: Date.now(),
      };

      try {
        const response = await invokeLLM({
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt }
          ],
          maxTokens: params?.max_tokens || 2048,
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

        // 标准化结果格式
        const normalizedResults = results.map((r: Record<string, unknown>, i: number) => ({
          originalText: (r.text as string) || texts[i] || "",
          labels: Array.isArray(r.labels) ? r.labels : [String(r.labels || r.label || "未知")],
          reason: String(r.reason || r.explanation || ""),
          confidence: typeof r.confidence === 'number' ? r.confidence : 0.8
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
        console.error("Annotation error:", error);
        throw new Error(`标注失败: ${error instanceof Error ? error.message : '未知错误'}`);
      }
    }),
});

// ==========================================
// LoRA 模拟路由
// ==========================================
const loraParamsSchema = z.object({
  learning_rate: z.number(),
  num_epochs: z.number(),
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
    loss = 0.3 + 2.2 * decay + Math.random() * 0.1;
    valLoss = 0.35 + 2.4 * decay + Math.random() * 0.15;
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
      bestEpoch: Math.max(1, epochs - 1),
      totalTrainingTime: `${(epochs * 2.5).toFixed(1)} 分钟`,
      parameterCount: `${(params.lora_r * 768 * 2 / 1000000).toFixed(2)}M`
    },
    beforeAfterExamples: sampleInputs.map(input => ({
      input,
      beforeOutput: "（训练前）模型输出较为通用，缺乏针对性...",
      afterOutput: "（训练后）模型输出更加专业和准确...",
      explanation: "经过LoRA微调后，模型在特定任务上的表现有明显提升。"
    })),
    insights: [
      `当前学习率 ${params.learning_rate} 适合 LoRA 微调，训练较为稳定。`,
      `LoRA 秩 r=${params.lora_r} 提供了足够的表达能力，同时保持了参数效率。`,
      `${epochs} 个 epoch 的训练使模型充分学习了任务特征，但需注意过拟合风险。`,
      `建议监控验证集 loss，如果出现上升趋势可以提前停止训练。`
    ],
    parameterAnalysis: `当前参数配置分析：学习率 ${params.learning_rate} 处于合理范围；LoRA 秩 r=${params.lora_r} 在效果和效率之间取得了平衡；dropout=${params.lora_dropout} 提供了适度的正则化。整体配置适合中等规模的微调任务。`
  };
}

// ==========================================
// 学习引擎路由
// ==========================================
const engineRouter = router({
  // 获取学习状态
  getState: protectedProcedure.query(async ({ ctx }) => {
    let state = await getLearningStateByUserId(ctx.user.id);
    if (!state) {
      state = await createLearningState(ctx.user.id);
    }
    return state;
  }),

  // 生成练习题
  generateQuiz: protectedProcedure
    .input(z.object({
      preferredTopic: z.string().optional(),
      preferredType: z.enum(["code_fill", "code_fix", "multiple_choice", "concept_explain"]).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      let state = await getLearningStateByUserId(ctx.user.id);
      if (!state) {
        state = await createLearningState(ctx.user.id);
      }

      const mastery = state.mastery;
      const weakestTopic = Object.entries(mastery)
        .sort(([, a], [, b]) => (a as number) - (b as number))[0][0];
      
      const topic = input.preferredTopic || weakestTopic;
      const quizType = input.preferredType || "multiple_choice";

      const prompt = `作为一个AI教学助手，请为学习者生成一道关于"${topic}"的练习题。

学习者当前掌握度：${JSON.stringify(mastery)}
题目类型：${quizType}

请生成JSON格式的题目：
{
  "id": "唯一ID",
  "type": "${quizType}",
  "topic": "${topic}",
  "difficulty": "easy/medium/hard",
  "question": "题目描述",
  "codeSnippet": "如果是代码题，这里放代码",
  "options": ["选项A", "选项B", "选项C", "选项D"],
  "hints": ["提示1", "提示2"],
  "correctAnswer": "正确答案"
}

题目应该：
1. 针对学习者的薄弱点
2. 难度适中，有一定挑战但不会太难
3. 与LLM API调用、参数理解、代码编写相关`;

      try {
        const response = await invokeLLM({
          messages: [
            { role: "system", content: "你是一个专业的编程教育专家，擅长设计有教育意义的练习题。只输出JSON格式。" },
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
          targetKnowledge: topic,
          expectedDifficulty: quiz.difficulty || "medium"
        };
      } catch (error) {
        console.error("Quiz generation error:", error);
        // 返回默认题目
        return {
          quiz: {
            id: `quiz_${Date.now()}`,
            type: quizType,
            topic,
            difficulty: "medium" as const,
            question: "在调用 Qwen API 时，哪个参数用于控制输出的随机性？",
            options: ["max_tokens", "temperature", "top_k", "model"],
            hints: ["这个参数的值越高，输出越随机"],
            correctAnswer: "temperature"
          },
          targetKnowledge: topic,
          expectedDifficulty: "medium"
        };
      }
    }),

  // 评估答案
  evaluateAnswer: protectedProcedure
    .input(z.object({
      quizId: z.string(),
      quizType: z.string(),
      topic: z.string(),
      difficulty: z.enum(["easy", "medium", "hard"]),
      question: z.string(),
      userAnswer: z.string(),
      correctAnswer: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const { quizType, topic, difficulty, question, userAnswer, correctAnswer } = input;

      const prompt = `请评估学习者的答案。

题目：${question}
题目类型：${quizType}
正确答案：${correctAnswer || "需要你判断"}
学习者答案：${userAnswer}

请返回JSON格式的评估结果：
{
  "isCorrect": true/false,
  "score": 0-100,
  "feedback": "详细的反馈，解释为什么对或错",
  "correctAnswer": "正确答案是什么",
  "explanation": "知识点讲解",
  "encouragement": "鼓励的话"
}`;

      let evaluation;
      try {
        const response = await invokeLLM({
          messages: [
            { role: "system", content: "你是一个友善的编程教师，擅长给出建设性的反馈。只输出JSON格式。" },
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
          userAnswer.toLowerCase().includes(correctAnswer.toLowerCase()) : 
          userAnswer.length > 10;
        
        evaluation = {
          isCorrect,
          score: isCorrect ? 100 : 30,
          feedback: isCorrect ? "回答正确！" : "答案不太对，请再想想。",
          correctAnswer: correctAnswer || "请参考相关文档",
          explanation: "这道题考察的是对LLM API参数的理解。",
          encouragement: "继续加油！每一次练习都是进步。"
        };
      }

      // 计算掌握度更新
      const masteryDelta = evaluation.isCorrect ? 0.1 : -0.05;
      const masteryUpdates: Record<string, number> = {};
      
      if (topic.includes("http") || topic.includes("HTTP")) {
        masteryUpdates.httpBasics = masteryDelta;
      }
      if (topic.includes("param") || topic.includes("参数")) {
        masteryUpdates.qwenParams = masteryDelta;
      }
      if (topic.includes("code") || topic.includes("代码")) {
        masteryUpdates.codeStructure = masteryDelta;
      }
      if (topic.includes("lora") || topic.includes("LoRA")) {
        masteryUpdates.loraBasics = masteryDelta;
      }
      if (topic.includes("prompt") || topic.includes("提示")) {
        masteryUpdates.promptEngineering = masteryDelta;
      }
      if (Object.keys(masteryUpdates).length === 0) {
        masteryUpdates.textAnnotation = masteryDelta;
      }

      // 更新学习状态
      const state = await getLearningStateByUserId(ctx.user.id);
      if (state) {
        const newMastery = { ...state.mastery };
        for (const [key, delta] of Object.entries(masteryUpdates)) {
          const k = key as keyof typeof newMastery;
          newMastery[k] = Math.max(0, Math.min(1, (newMastery[k] || 0) + delta));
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
          weakPoints: newWeakPoints
        });
      }

      // 记录练习
      await createQuizRecord({
        oderId: ctx.user.id,
        quizType,
        topic,
        difficulty,
        quizContent: { question },
        userAnswer,
        isCorrect: evaluation.isCorrect ? 1 : 0,
        score: evaluation.score,
        feedback: evaluation.feedback,
      });

      return {
        ...evaluation,
        masteryUpdates
      };
    }),
});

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
  lora: loraRouter,
  engine: engineRouter,
});

export type AppRouter = typeof appRouter;
