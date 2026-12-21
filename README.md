# LLM Classroom · Interactive lessons for beginners

**[Open the bilingual sampling lab →](https://aromaticlqy.github.io/llm-learning-classroom/)** · [Take the prediction challenge](https://aromaticlqy.github.io/llm-learning-classroom/#challenge) · No sign-in

[![Temperature and top-p experiment](preview.webp)](https://aromaticlqy.github.io/llm-learning-classroom/)

How can a beginner tell whether a change in model output came from the prompt, a setting, or random variation? This Chinese-language classroom pairs annotation exercises with generated Python and JavaScript examples and a simulated LoRA training lesson.

### Can a learner tell why a label disappeared?

In one simulated student help desk, **Housing appears zero times in 20 draws**. The same thing happens in a second run. Only one run makes Housing impossible. [Try the six decisions](https://aromaticlqy.github.io/llm-learning-classroom/#challenge) before reading the explanation.

The learning question is whether someone can apply the distinction between probability and frequency to a new context. This is a prototype lesson built with Codex. Its design can be inspected through the decisions it asks learners to make.

| Design choice | What a reviewer can check |
| --- | --- |
| Record predictions before showing B | Answers and confidence lock together. The first three café examples reveal feedback immediately. |
| Change the context and withhold feedback | The next three examples use help desk labels. Reasoning about temperature, sampling and filtering is tested in a different order. |
| Compare two identical counts | In one run a cutoff excludes Housing. In the other its probability is still about 11%. The review displays both cases side by side. |
| Prioritize confident errors | The most confident miss opens first, prioritizing the later case on a tie. A suggested experiment gives the learner a way to check their explanation. |

**Inspect the evidence.** Download the session JSON after decision six. Each trial includes both languages, the selected choice, confidence, answer key, scores, parameters, probabilities and counts. The paired check passes only when both zero-count cases are correct. Check [case definitions and scoring](docs/challenge.js) against the [sampler](docs/lab.js). The tests exercise all 64 binary response patterns.

**What remains unknown.** These are fixed, open-book examples and immediate transfer questions. A learner can revisit the sandbox or restart. A correct pair could occur by guessing. No learner outcomes have been measured. To test retention, a follow-up would need fresh examples, a delayed assessment and a comparison group. Answers stay in page memory until restart or reload. No individual responses are sent to a server.

### Sampling lab · No installation

Open `docs/index.html` directly in a browser. Set top-p to 1, then compare temperatures of 0, 1 and 2. Hold the seed constant to isolate a parameter, or resample to see the effect of chance. Download CSV to reproduce the chart. English and Chinese are available.

**Run a paired experiment.** Save A with temperature 1 and top-p 1. Resample. The observed frequencies can move even when the theoretical distance is zero. Restore A, set temperature to zero, then compare the two distributions with the same random sequence. Export both runs in one CSV and check the four rows for each condition.

The distance is half the sum of absolute differences in token probabilities. It ranges from zero for identical distributions to one for disjoint support. Each token’s change is shown in percentage points.

The lab computes softmax and nucleus sampling on four invented scores. It does not call a model. Run `node --test tests/sampling.cjs` to check the sampler, including all 820 slider combinations for the default example.

Run `python tests/lab_flow.py` with Playwright and Chromium installed to exercise both viewports and check the exported data.

### Start without credentials

Use Node 22.12+ or Node 24 and pnpm 10. From the repository root run `pnpm install`, `pnpm build`, then `pnpm start`. Visit the port printed by the server, normally [localhost:3000](http://localhost:3000).

| Route | What to try without an account |
| --- | --- |
| [/learn](http://localhost:3000/learn) | Answer three questions, review mistakes and retry. Progress stays in memory. |
| [/text-lab](http://localhost:3000/text-lab) | Set temperature to zero and inspect the Python and JavaScript examples. Online annotation requires a configured server. |
| [/lora](http://localhost:3000/lora) | Set eight epochs. Find the lowest validation loss and compare it with the last epoch. The local curve is a teaching formula. |

Run `pnpm check` and `pnpm exec vitest run server/classroom.test.ts` to check types and the request contract. Tests mock network access. No model accuracy or training results are claimed.

**Try one controlled comparison with a configured provider.** Keep the text and prompt fixed, change only temperature, and repeat each setting several times. Record which labels change. A stable label can still be wrong, so compare it with a human judgment too.

The training curves are illustrative. The exercise above is a suggested lesson, with no measured outcomes claimed.

[MixYouth · Career studio](https://github.com/AromaticLQY/Vibe-learning) · [中文说明](#llm-学习教室) · [AI-assisted coding example](https://github.com/AromaticLQY/ai_vibe_coding_demo)

---

# LLM 学习教室

> 自动化标注 · 参数学习 · 代码实践

一个面向初学者的大语言模型（LLM）学习平台，通过交互式实验帮助用户理解 LLM API 调用、参数调优和模型微调的核心概念。

## 为什么同样是零次，解释却不同？

[进入双语预测挑战](https://aromaticlqy.github.io/llm-learning-classroom/#challenge)。前三题以咖啡馆点单为例，先预测下一组数据，并记录把握程度，再查看计算结果。后三题换到学生服务台，全部答完再复盘。

两组实验中，住宿标签都出现了零次。一组已经把住宿过滤掉，另一组仍有机会抽中。复盘页会并排显示这两次判断，并优先展开最有把握却答错的题。可以导出 JSON，逐项核对原始分数、抽样条件、预测和结果。题目固定，刷新即清空。该练习尚未经过真实学生验证。

## 功能特性

### 1. 文本标注实验台
- **多文本批量标注**：支持情感分析、文本分类、信息抽取等任务
- **参数控制台**：可视化调整 temperature、top_p、max_tokens 等参数
- **实时代码教室**：根据当前配置自动生成 Python/JavaScript 调用代码
- **行级代码讲解**：点击任意代码行查看详细解释

### 2. LoRA 微调教学
- **参数模拟器**：调整 learning_rate、lora_r、lora_alpha 等超参数
- **训练曲线可视化**：模拟展示 loss 变化趋势
- **训练前后对比**：直观展示微调效果
- **参数详解**：每个参数都有面向新手的详细解释

### 3. 自适应学习中心
- **智能出题**：根据学习进度推荐练习题
- **多种题型**：选择题、代码填空、代码纠错、概念解释
- **知识点追踪**：记录各知识点掌握度
- **即时反馈**：答题后获得详细解析和建议

## 技术栈

- **前端**：React 19 + TypeScript + Tailwind CSS 4 + shadcn/ui
- **后端**：Node.js + Express + tRPC
- **数据库**：TiDB (MySQL 兼容)
- **LLM**：Qwen API (OpenAI 兼容格式)

## 项目结构

```
llm-learning-classroom/
├── client/                 # 前端代码
│   ├── src/
│   │   ├── components/     # 可复用组件
│   │   │   ├── ParamConsole.tsx    # 参数控制台
│   │   │   ├── CodeClassroom.tsx   # 代码教室
│   │   │   └── ui/                 # shadcn/ui 组件
│   │   ├── pages/          # 页面组件
│   │   │   ├── Home.tsx           # 课程首页
│   │   │   ├── TextLab.tsx        # 文本标注实验台
│   │   │   ├── Practice.tsx       # 访客练习
│   │   │   ├── LoRALab.tsx        # LoRA 微调教学
│   │   │   └── LearningCenter.tsx # 学习中心
│   │   ├── lib/            # 工具函数
│   │   └── contexts/       # React Context
│   └── public/             # 静态资源
├── server/                 # 后端代码
│   ├── routers.ts          # API 路由定义
│   ├── db.ts               # 数据库操作
│   └── _core/              # 核心模块
├── shared/                 # 前后端共享
│   └── types.ts            # 类型定义
├── knowledge/              # 知识库
│   ├── qwenParams.json     # Qwen 参数元数据
│   ├── loraParams.json     # LoRA 参数元数据
│   └── codeSnippets.json   # 代码解释知识库
└── drizzle/                # 数据库 Schema
    └── schema.ts
```

## 快速开始

### 环境要求

- Node.js 22.12+ 或 24
- pnpm 10
- MySQL 兼容数据库（可选，用于持久化学习状态）

### 安装依赖

```bash
pnpm install
```

### 配置环境变量

访客练习、本地模拟及代码预览均可跳过本节。自适应练习另需配置登录服务、数据库和模型。不要将此教学服务直接暴露在公网，在线接口没有按人计费或限流保护。默认监听本机，修改 HOST 前请先配置访问控制。

在线标注需服务商支持 qwen-plus 和所选采样参数。仅在本机 .env 中填写模型服务地址和凭据，地址不含 /v1/chat/completions。复制出的 Python 或 Node.js 示例使用独立环境变量 LLM_API_URL（完整接口地址）和 LLM_API_KEY。Python 示例需安装 requests。请仅使用非敏感文本。

```env
# 数据库连接（可选）
DATABASE_URL=mysql://user:password@host:port/database

# LLM API 配置
BUILT_IN_FORGE_API_KEY=your-api-key
BUILT_IN_FORGE_API_URL=https://api.example.com

# JWT 密钥
JWT_SECRET=your-jwt-secret
```

### 启动开发服务器

```bash
pnpm dev
```

访问 http://localhost:3000

### 构建生产版本

```bash
pnpm build
pnpm start
```

## API 接口

### 文本标注

```typescript
// POST /api/trpc/text.annotate
{
  texts: string[],        // 要标注的文本数组
  model: string,          // 模型名称
  taskType: "sentiment" | "classification" | "extraction" | "custom",
  promptTemplate: string, // 提示词模板
  params: {               // 可选参数
    temperature?: number,
    top_p?: number,
    max_tokens?: number,
    // ...
  }
}
```

### LoRA 模拟

```typescript
// POST /api/trpc/lora.simulate
{
  params: {
    learning_rate: number,
    num_epochs: number,
    lora_r: number,
    lora_alpha: number,
    lora_dropout: number,
    batch_size: number,
    warmup_ratio: number,
    weight_decay: number
  },
  taskDescription: string,
  trainDataSummary: string,
  sampleInputs: string[]
}
```

### 学习引擎

```typescript
// GET /api/trpc/engine.getState
// 获取当前用户的学习状态

// POST /api/trpc/engine.generateQuiz
{
  preferredTopic?: string,
  preferredType?: "code_fill" | "code_fix" | "multiple_choice" | "concept_explain"
}

// POST /api/trpc/engine.submitAnswer
{
  quizId: string,
  quizType: string,
  topic: string,
  difficulty: "easy" | "medium" | "hard",
  question: string,
  userAnswer: string,
  correctAnswer?: string
}
```

## 参数说明

### Qwen 生成参数

| 参数 | 类型 | 范围 | 说明 |
|------|------|------|------|
| temperature | number | 0-2 | 控制输出随机性 |
| top_p | number | 0-1 | 核采样阈值 |
| max_tokens | number | 1-8192 | 最大生成长度 |
| repetition_penalty | number | 1-2 | 重复惩罚系数 |
| seed | number | - | 随机种子（可选） |

### LoRA 微调参数

| 参数 | 类型 | 推荐值 | 说明 |
|------|------|--------|------|
| learning_rate | number | 1e-4 | 学习率 |
| num_epochs | number | 3 | 训练轮数 |
| lora_r | number | 8 | LoRA 秩 |
| lora_alpha | number | 16 | LoRA 缩放因子 |
| lora_dropout | number | 0.1 | Dropout 比例 |
| batch_size | number | 4 | 批次大小 |

## 贡献指南

欢迎提交 Issue 和 Pull Request！

1. Fork 本仓库
2. 创建特性分支：`git checkout -b feature/amazing-feature`
3. 提交更改：`git commit -m 'Add amazing feature'`
4. 推送分支：`git push origin feature/amazing-feature`
5. 提交 Pull Request

## 许可证

MIT License

## 致谢

- [Qwen](https://github.com/QwenLM/Qwen) - 阿里云通义千问大模型
- [shadcn/ui](https://ui.shadcn.com/) - 精美的 React 组件库
- [Tailwind CSS](https://tailwindcss.com/) - 实用优先的 CSS 框架
