import { useState, useMemo, useCallback } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Copy, Check, Code2, BookOpen, ChevronRight, Loader2, Sparkles, Database } from "lucide-react";
import { cn } from "@/lib/utils";
import { trpc } from "@/lib/trpc";
import type { QwenParams, RequestSnapshot } from "@shared/types";

// 代码片段解释知识库（本地）
const codeExplanations: Record<string, { short: string; long: string; level?: string; examples?: string[] }> = {
  IMPORT_REQUESTS: {
    short: "导入 Python 的 HTTP 请求库。",
    long: "requests 是 Python 中最流行的 HTTP 客户端库，用于发送网络请求。它简化了与 Web API 交互的过程，让你可以用几行代码就完成 GET、POST 等请求。如果你的环境没有安装，可以用 pip install requests 来安装。",
    level: "beginner",
    examples: ["pip install requests", "import requests"]
  },
  IMPORT_JSON: {
    short: "导入 Python 的 JSON 处理模块。",
    long: "json 是 Python 内置的模块，用于处理 JSON 格式的数据。JSON（JavaScript Object Notation）是 Web API 最常用的数据交换格式。你可以用 json.dumps() 将 Python 对象转为 JSON 字符串，用 json.loads() 将 JSON 字符串解析为 Python 对象。",
    level: "beginner"
  },
  API_URL: {
    short: "定义 API 的请求地址。",
    long: "这是 API 的端点 URL。所有的文本生成请求都发送到这个地址。URL 中的 'chat/completions' 表示这是一个对话补全接口，遵循 OpenAI 兼容的 API 格式。大多数 LLM 提供商都支持这个标准格式。",
    level: "beginner"
  },
  API_KEY: {
    short: "设置 API 访问凭证（认证头）。",
    long: "Authorization 头用于身份验证，告诉服务器你是谁。'Bearer' 是一种常见的认证方案，后面跟着你的 API Key。请务必保护好你的 API Key，不要在公开代码中暴露它。建议使用环境变量来存储敏感信息。",
    level: "beginner",
    examples: ["export LLM_API_KEY='your-key'", "api_key = os.environ.get('LLM_API_KEY')"]
  },
  CONTENT_TYPE: {
    short: "声明请求体的数据格式为 JSON。",
    long: "Content-Type 头告诉服务器我们发送的数据是什么格式。'application/json' 表示请求体是 JSON 格式的数据。这是 API 调用中最常用的数据格式。",
    level: "beginner"
  },
  MODEL: {
    short: "指定要使用的模型名称。",
    long: "model 参数指定你想调用哪个具体的模型。Qwen 系列模型包括：qwen-turbo（快速响应）、qwen-plus（平衡性能）、qwen-max（最强能力）。不同模型的能力、速度和价格都不同，选择时需要根据任务需求和预算来权衡。",
    level: "beginner"
  },
  MESSAGES: {
    short: "构建对话消息列表。",
    long: "messages 是一个数组，包含了对话的历史记录。每条消息都有 'role'（角色）和 'content'（内容）两个字段。常见的角色有：'system'（系统提示，设定 AI 行为）、'user'（用户输入）、'assistant'（AI 回复）。通过维护消息历史，可以实现多轮对话。",
    level: "intermediate"
  },
  SYSTEM_MSG: {
    short: "系统消息，设定 AI 的角色和行为规则。",
    long: "system 角色的消息是给 AI 的指令手册，它不会直接出现在对话中，但会影响 AI 的所有回复。你可以在这里定义 AI 应该扮演什么角色、遵循什么规则、输出什么格式等。好的系统提示词能显著提升输出质量。",
    level: "intermediate",
    examples: ["你是一个专业的翻译助手，请将用户输入的中文翻译成英文。", "你是一个代码审查专家，请检查代码中的潜在问题。"]
  },
  USER_MSG: {
    short: "用户消息，包含实际要处理的内容。",
    long: "user 角色的消息代表用户的输入，是 AI 需要响应的内容。在标注任务中，这里通常包含需要被分析的文本。",
    level: "beginner"
  },
  TEMPERATURE: {
    short: "温度参数，控制输出的随机程度。",
    long: "temperature 控制模型生成文本时的随机性，取值范围 0-2。较低的值（如 0.1）让输出更确定、更保守，适合需要一致性的任务如标注；较高的值（如 1.5）让输出更多样、更有创意，适合创意写作。对于标注任务，通常建议使用 0.1-0.5。",
    level: "intermediate",
    examples: ["temperature: 0.1  # 确定性输出", "temperature: 1.0  # 平衡", "temperature: 1.5  # 创意输出"]
  },
  TOP_P: {
    short: "核采样参数，限制候选词的概率范围。",
    long: "top_p（核采样）只从累计概率达到 p 值的词中采样。例如 top_p=0.9 表示只考虑概率最高的 90% 的词。通常建议只调整 temperature 或 top_p 其中之一，同时调整可能导致不可预测的结果。",
    level: "advanced"
  },
  MAX_TOKENS: {
    short: "限制生成的最大长度。",
    long: "max_tokens 设置模型最多生成多少个 token。一个 token 大约是 0.75 个英文单词或 0.5 个中文字符。设置这个值可以控制输出长度和 API 成本。对于标注任务，通常 512-2048 就足够了。",
    level: "beginner"
  },
  SEND_REQUEST: {
    short: "发送 POST 请求到 API 服务器。",
    long: "requests.post() 方法发送一个 HTTP POST 请求。POST 是用于提交数据的 HTTP 方法，适合发送较大的请求体。参数包括：URL（请求地址）、headers（请求头）、json（自动将字典转为 JSON 并设置 Content-Type）。",
    level: "beginner"
  },
  CHECK_RESPONSE: {
    short: "检查请求是否成功。",
    long: "response.status_code 是 HTTP 状态码，200 表示请求成功。常见的状态码还有：400（请求格式错误）、401（认证失败，检查 API Key）、429（请求太频繁，需要限流）、500（服务器错误）。",
    level: "beginner"
  },
  PARSE_JSON: {
    short: "将响应的 JSON 数据解析为 Python 对象。",
    long: "response.json() 方法将服务器返回的 JSON 字符串解析为 Python 字典或列表。这比手动调用 json.loads(response.text) 更方便。",
    level: "beginner"
  },
  EXTRACT_CONTENT: {
    short: "从响应中提取 AI 生成的文本内容。",
    long: "API 响应是一个嵌套的 JSON 结构。'choices' 是一个数组，包含模型生成的所有候选回复（通常只有一个）。我们取第一个 [0]，然后访问 'message' 中的 'content' 字段，这就是 AI 实际生成的文本。",
    level: "intermediate"
  }
};

interface CodeLine {
  code: string;
  explanationKey?: string;
  indent?: number;
}

interface CodeClassroomProps {
  requestSnapshot?: RequestSnapshot;
  params: QwenParams;
  systemPrompt?: string;
  userPrompt?: string;
  className?: string;
}

interface DynamicExplanation {
  source: "local" | "llm" | "fallback";
  explanation: string;
  level?: string;
  examples?: string[];
  relatedConcepts?: string[];
  tips?: string[];
}

export function CodeClassroom({ 
  requestSnapshot, 
  params, 
  systemPrompt = "你是一个专业的文本标注助手。", 
  userPrompt = "请分析以下文本...",
  className 
}: CodeClassroomProps) {
  const [selectedLine, setSelectedLine] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);
  const [language, setLanguage] = useState<"python" | "javascript">("python");
  const [dynamicExplanation, setDynamicExplanation] = useState<DynamicExplanation | null>(null);
  const [isLoadingExplanation, setIsLoadingExplanation] = useState(false);

  // API mutation for dynamic code explanation
  const explainLineMutation = trpc.code.explainLine.useMutation();

  // 根据当前参数生成代码
  const codeLines = useMemo((): CodeLine[] => {
    if (language === "python") {
      return generatePythonCode(params, systemPrompt, userPrompt, requestSnapshot);
    }
    return generateJavaScriptCode(params, systemPrompt, userPrompt, requestSnapshot);
  }, [language, params, systemPrompt, userPrompt, requestSnapshot]);

  const fullCode = useMemo(() => {
    return codeLines.map(line => "  ".repeat(line.indent || 0) + line.code).join("\n");
  }, [codeLines]);

  const handleCopy = useCallback(async () => {
    await navigator.clipboard.writeText(fullCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }, [fullCode]);

  // 处理代码行点击 - 优先本地知识库，否则调用API
  const handleLineClick = useCallback(async (index: number) => {
    setSelectedLine(index);
    const line = codeLines[index];
    
    if (!line?.code.trim()) {
      setDynamicExplanation(null);
      return;
    }

    // 1. 首先检查本地知识库
    if (line.explanationKey && codeExplanations[line.explanationKey]) {
      const localExplanation = codeExplanations[line.explanationKey];
      setDynamicExplanation({
        source: "local",
        explanation: localExplanation.long,
        level: localExplanation.level,
        examples: localExplanation.examples,
      });
      return;
    }

    // 2. 本地没有，调用API动态生成
    setIsLoadingExplanation(true);
    try {
      // 获取上下文（前后各2行）
      const contextLines = codeLines
        .slice(Math.max(0, index - 2), Math.min(codeLines.length, index + 3))
        .map(l => "  ".repeat(l.indent || 0) + l.code)
        .join("\n");

      const result = await explainLineMutation.mutateAsync({
        lineContent: line.code,
        lineNumber: index + 1,
        context: contextLines,
        language,
      });

      setDynamicExplanation({
        source: result.source,
        explanation: result.explanation,
        level: result.level,
        examples: result.examples,
        relatedConcepts: result.relatedConcepts,
        tips: result.tips,
      });
    } catch (error) {
      console.error("Failed to get explanation:", error);
      setDynamicExplanation({
        source: "fallback",
        explanation: `这行代码是 ${language === "python" ? "Python" : "JavaScript"} 程序的一部分。点击其他带有高亮的代码行可以查看更详细的解释。`,
        level: "beginner",
      });
    } finally {
      setIsLoadingExplanation(false);
    }
  }, [codeLines, language, explainLineMutation]);

  // 获取当前选中行的解释（兼容旧逻辑）
  const selectedExplanation = useMemo(() => {
    if (dynamicExplanation) return dynamicExplanation;
    if (selectedLine === null) return null;
    const line = codeLines[selectedLine];
    if (!line?.explanationKey) return null;
    const local = codeExplanations[line.explanationKey];
    if (!local) return null;
    return {
      source: "local" as const,
      explanation: local.long,
      level: local.level,
      examples: local.examples,
    };
  }, [selectedLine, codeLines, dynamicExplanation]);

  return (
    <Card className={cn("flex flex-col", className)}>
      <CardHeader className="pb-3">
        <div className="flex flex-wrap gap-3 items-center justify-between">
          <div>
            <CardTitle className="text-lg flex items-center gap-2">
              <span className="bg-primary/10 p-1.5 rounded">
                <Code2 className="h-4 w-4 text-primary" />
              </span>
              实时代码教室
            </CardTitle>
            <CardDescription className="mt-1">
              点击任意代码行查看详细解释
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <Tabs value={language} onValueChange={(v) => {
              setLanguage(v as "python" | "javascript");
              setSelectedLine(null);
              setDynamicExplanation(null);
            }}>
              <TabsList className="h-8">
                <TabsTrigger value="python" className="text-xs px-3">Python</TabsTrigger>
                <TabsTrigger value="javascript" className="text-xs px-3">JavaScript</TabsTrigger>
              </TabsList>
            </Tabs>
            <Button variant="outline" size="sm" aria-label="复制代码" onClick={handleCopy}>
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-4 min-w-0 px-2">
        {/* 代码区域 */}
        <div className="flex-1 min-w-0">
          <div className="overflow-auto h-[400px] rounded-lg bg-[#1e1e2e] p-4">
            <pre className="text-sm font-mono">
              {codeLines.map((line, index) => (
                <div
                  key={index}
                  className={cn(
                    "px-2 py-0.5 -mx-2 rounded cursor-pointer transition-colors",
                    selectedLine === index 
                      ? "bg-primary/20 border-l-2 border-primary" 
                      : "hover:bg-white/5",
                    line.explanationKey ? "text-[#cdd6f4]" : "text-[#6c7086]"
                  )}
                  onClick={() => handleLineClick(index)}
                >
                  <span className="text-[#6c7086] select-none w-6 inline-block text-right mr-4">
                    {index + 1}
                  </span>
                  <span style={{ paddingLeft: `${(line.indent || 0) * 1}rem` }}>
                    {highlightCode(line.code, language)}
                  </span>
                </div>
              ))}
            </pre>
          </div>
        </div>

        {/* 解释面板 */}
        <div className="w-full min-w-0">
          <Card className="h-full">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2">
                <BookOpen className="h-4 w-4" />
                代码讲解
                {selectedExplanation && (
                  <Badge variant="outline" className="ml-auto text-xs">
                    {selectedExplanation.source === "local" ? (
                      <><Database className="h-3 w-3 mr-1" />本地知识库</>
                    ) : selectedExplanation.source === "llm" ? (
                      <><Sparkles className="h-3 w-3 mr-1" />AI 生成</>
                    ) : (
                      "默认"
                    )}
                  </Badge>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {isLoadingExplanation ? (
                <div className="flex flex-col items-center justify-center h-32">
                  <Loader2 className="h-6 w-6 animate-spin text-primary mb-2" />
                  <p className="text-sm text-muted-foreground">正在生成解释...</p>
                </div>
              ) : selectedExplanation ? (
                <div className="space-y-3 fade-in">
                  {/* 难度级别 */}
                  {selectedExplanation.level && (
                    <Badge 
                      variant={
                        selectedExplanation.level === "beginner" ? "default" :
                        selectedExplanation.level === "intermediate" ? "secondary" : "outline"
                      }
                      className="text-xs"
                    >
                      {selectedExplanation.level === "beginner" ? "入门" :
                       selectedExplanation.level === "intermediate" ? "进阶" : "高级"}
                    </Badge>
                  )}
                  
                  {/* 主要解释 */}
                  <div className="p-3 rounded-lg bg-primary/5 border border-primary/20">
                    <p className="text-sm leading-relaxed">
                      {selectedExplanation.explanation}
                    </p>
                  </div>
                  
                  {/* 当前代码 */}
                  {selectedLine !== null && codeLines[selectedLine]?.code && (
                    <div className="p-2 rounded bg-muted">
                      <p className="text-xs text-muted-foreground mb-1">当前代码：</p>
                      <code className="text-xs font-mono text-foreground break-all">
                        {codeLines[selectedLine].code.trim()}
                      </code>
                    </div>
                  )}
                  
                  {/* 示例代码 */}
                  {selectedExplanation.examples && selectedExplanation.examples.length > 0 && (
                    <div className="space-y-1">
                      <p className="text-xs font-medium text-muted-foreground">示例：</p>
                      {selectedExplanation.examples.map((example, i) => (
                        <code key={i} className="block text-xs font-mono bg-muted p-1.5 rounded">
                          {example}
                        </code>
                      ))}
                    </div>
                  )}
                  
                  {/* 相关概念 */}
                  {selectedExplanation.relatedConcepts && selectedExplanation.relatedConcepts.length > 0 && (
                    <div className="space-y-1">
                      <p className="text-xs font-medium text-muted-foreground">相关概念：</p>
                      <div className="flex flex-wrap gap-1">
                        {selectedExplanation.relatedConcepts.map((concept, i) => (
                          <Badge key={i} variant="outline" className="text-xs">
                            {concept}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}
                  
                  {/* 实用技巧 */}
                  {selectedExplanation.tips && selectedExplanation.tips.length > 0 && (
                    <div className="space-y-1 pt-2 border-t">
                      <p className="text-xs font-medium text-muted-foreground flex items-center gap-1">
                        <Sparkles className="h-3 w-3" />
                        实用技巧
                      </p>
                      {selectedExplanation.tips.map((tip, i) => (
                        <p key={i} className="text-xs text-muted-foreground">
                          • {tip}
                        </p>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center h-32 text-center">
                  <ChevronRight className="h-8 w-8 text-muted-foreground/30 mb-2" />
                  <p className="text-sm text-muted-foreground">
                    点击上方代码行
                  </p>
                  <p className="text-xs text-muted-foreground">
                    查看详细解释
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </CardContent>
    </Card>
  );
}

// 生成 Python 代码
function generatePythonCode(
  params: QwenParams, 
  systemPrompt: string, 
  userPrompt: string,
  snapshot?: RequestSnapshot
): CodeLine[] {
  const lines: CodeLine[] = [
    { code: "import requests", explanationKey: "IMPORT_REQUESTS" },
    { code: "import os" },
    { code: "import json", explanationKey: "IMPORT_JSON" },
    { code: "" },
    { code: "# API 配置" },
    { code: `API_URL = os.environ["LLM_API_URL"]`, explanationKey: "API_URL" },
    { code: `API_KEY = os.environ["LLM_API_KEY"]`, explanationKey: "API_KEY" },
    { code: "" },
    { code: "# 请求头", explanationKey: "CONTENT_TYPE" },
    { code: "headers = {" },
    { code: `"Authorization": f"Bearer {API_KEY}",`, indent: 1 },
    { code: `"Content-Type": "application/json"`, indent: 1 },
    { code: "}" },
    { code: "" },
    { code: "# 请求体", explanationKey: "MESSAGES" },
    { code: "payload = {" },
    { code: `"model": "qwen-plus",`, indent: 1, explanationKey: "MODEL" },
    { code: `"messages": [`, indent: 1 },
    { code: `{"role": "system", "content": "${escapeString(systemPrompt)}"},`, indent: 2, explanationKey: "SYSTEM_MSG" },
    { code: `{"role": "user", "content": "${escapeString(userPrompt)}"}`, indent: 2, explanationKey: "USER_MSG" },
    { code: `],`, indent: 1 },
  ];

  // 添加参数
  if (params.temperature !== undefined) {
    lines.push({ code: `"temperature": ${params.temperature},`, indent: 1, explanationKey: "TEMPERATURE" });
  }
  if (params.top_p !== undefined) {
    lines.push({ code: `"top_p": ${params.top_p},`, indent: 1, explanationKey: "TOP_P" });
  }
  if (params.max_tokens !== undefined) {
    lines.push({ code: `"max_tokens": ${params.max_tokens},`, indent: 1, explanationKey: "MAX_TOKENS" });
  }
  if (params.top_k !== undefined) lines.push({ code: `"top_k": ${params.top_k},`, indent: 1 });
  if (params.repetition_penalty !== undefined) {
    lines.push({ code: `"repetition_penalty": ${params.repetition_penalty},`, indent: 1 });
  }
  if (params.seed !== undefined && params.seed !== null) {
    lines.push({ code: `"seed": ${params.seed},`, indent: 1 });
  }

  lines.push({ code: "}" });
  lines.push({ code: "" });
  lines.push({ code: "# 发送请求", explanationKey: "SEND_REQUEST" });
  lines.push({ code: "response = requests.post(API_URL, headers=headers, json=payload)" });
  lines.push({ code: "" });
  lines.push({ code: "# 处理响应", explanationKey: "CHECK_RESPONSE" });
  lines.push({ code: "if response.status_code == 200:" });
  lines.push({ code: "result = response.json()", indent: 1, explanationKey: "PARSE_JSON" });
  lines.push({ code: `content = result['choices'][0]['message']['content']`, indent: 1, explanationKey: "EXTRACT_CONTENT" });
  lines.push({ code: "print(content)", indent: 1 });
  lines.push({ code: "else:" });
  lines.push({ code: `print(f"Error: {response.status_code}")`, indent: 1 });
  lines.push({ code: "print(response.text)", indent: 1 });

  return lines;
}

// 生成 JavaScript 代码
function generateJavaScriptCode(
  params: QwenParams, 
  systemPrompt: string, 
  userPrompt: string,
  snapshot?: RequestSnapshot
): CodeLine[] {
  const lines: CodeLine[] = [
    { code: "// 使用 fetch API 调用 LLM" },
    { code: "" },
    { code: `const API_URL = process.env.LLM_API_URL;`, explanationKey: "API_URL" },
    { code: `const API_KEY = process.env.LLM_API_KEY;`, explanationKey: "API_KEY" },
    { code: "" },
    { code: "async function callLLM() {" },
    { code: "const response = await fetch(API_URL, {", indent: 1, explanationKey: "SEND_REQUEST" },
    { code: `method: "POST",`, indent: 2 },
    { code: `headers: {`, indent: 2, explanationKey: "CONTENT_TYPE" },
    { code: `"Authorization": \`Bearer \${API_KEY}\`,`, indent: 3 },
    { code: `"Content-Type": "application/json"`, indent: 3 },
    { code: `},`, indent: 2 },
    { code: `body: JSON.stringify({`, indent: 2 },
    { code: `model: "qwen-plus",`, indent: 3, explanationKey: "MODEL" },
    { code: `messages: [`, indent: 3, explanationKey: "MESSAGES" },
    { code: `{ role: "system", content: "${escapeString(systemPrompt)}" },`, indent: 4, explanationKey: "SYSTEM_MSG" },
    { code: `{ role: "user", content: "${escapeString(userPrompt)}" }`, indent: 4, explanationKey: "USER_MSG" },
    { code: `],`, indent: 3 },
  ];

  // 添加参数
  if (params.temperature !== undefined) {
    lines.push({ code: `temperature: ${params.temperature},`, indent: 3, explanationKey: "TEMPERATURE" });
  }
  if (params.top_p !== undefined) {
    lines.push({ code: `top_p: ${params.top_p},`, indent: 3, explanationKey: "TOP_P" });
  }
  if (params.max_tokens !== undefined) {
    lines.push({ code: `max_tokens: ${params.max_tokens},`, indent: 3, explanationKey: "MAX_TOKENS" });
  }

  if (params.top_k !== undefined) lines.push({ code: `top_k: ${params.top_k},`, indent: 3 });
  if (params.repetition_penalty !== undefined) lines.push({ code: `repetition_penalty: ${params.repetition_penalty},`, indent: 3 });
  lines.push({ code: `})`, indent: 2 });
  lines.push({ code: `});`, indent: 1 });
  lines.push({ code: "" });
  lines.push({ code: "if (response.ok) {", indent: 1, explanationKey: "CHECK_RESPONSE" });
  lines.push({ code: "const result = await response.json();", indent: 2, explanationKey: "PARSE_JSON" });
  lines.push({ code: "const content = result.choices[0].message.content;", indent: 2, explanationKey: "EXTRACT_CONTENT" });
  lines.push({ code: "console.log(content);", indent: 2 });
  lines.push({ code: "return content;", indent: 2 });
  lines.push({ code: "} else {", indent: 1 });
  lines.push({ code: "console.error(`Error: ${response.status}`);", indent: 2 });
  lines.push({ code: "}", indent: 1 });
  lines.push({ code: "}" });
  lines.push({ code: "" });
  lines.push({ code: "// 调用函数" });
  lines.push({ code: "callLLM();" });

  return lines;
}

// 转义字符串中的特殊字符
function escapeString(str: string): string {
  return JSON.stringify(str).slice(1, -1);
}

// 简单的语法高亮
function highlightCode(code: string, language: string): React.ReactNode {
  const keywords = language === "python" 
    ? ["import", "from", "def", "if", "else", "elif", "for", "while", "return", "print", "True", "False", "None", "async", "await"]
    : ["const", "let", "var", "function", "async", "await", "if", "else", "for", "while", "return", "true", "false", "null", "undefined"];
  
  const parts: React.ReactNode[] = [];
  const codeId = code.slice(0, 20).replace(/[^a-zA-Z0-9]/g, '_');
  let keyCounter = 0;

  // 处理字符串
  const stringRegex = /(["'`])(?:(?!\1)[^\\]|\\.)*\1|f"[^"]*"/g;
  let lastIndex = 0;
  let match;

  while ((match = stringRegex.exec(code)) !== null) {
    if (match.index > lastIndex) {
      parts.push(highlightKeywords(code.slice(lastIndex, match.index), keywords, `${codeId}_kw_${keyCounter++}`));
    }
    parts.push(
      <span key={`${codeId}_str_${keyCounter++}`} className="text-[#a6e3a1]">{match[0]}</span>
    );
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < code.length) {
    parts.push(highlightKeywords(code.slice(lastIndex), keywords, `${codeId}_kw_${keyCounter}`));
  }

  return parts.length > 0 ? <>{parts}</> : code;
}

function highlightKeywords(text: string, keywords: string[], baseKey: string): React.ReactNode {
  const parts: React.ReactNode[] = [];
  const regex = new RegExp(`\\b(${keywords.join("|")})\\b`, "g");
  let lastIndex = 0;
  let match;
  let keyCounter = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(<span key={`${baseKey}_t_${keyCounter++}`}>{text.slice(lastIndex, match.index)}</span>);
    }
    parts.push(
      <span key={`${baseKey}_k_${keyCounter++}`} className="text-[#cba6f7]">{match[0]}</span>
    );
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < text.length) {
    parts.push(<span key={`${baseKey}_e_${keyCounter}`}>{text.slice(lastIndex)}</span>);
  }

  return parts.length > 0 ? <>{parts}</> : text;
}

export default CodeClassroom;
