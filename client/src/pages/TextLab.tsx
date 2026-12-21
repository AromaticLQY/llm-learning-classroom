import { useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Slider } from "@/components/ui/slider";
import { toast } from "sonner";
import { 
  FileText, 
  Play, 
  Loader2,
  Plus,
  Trash2,
  RotateCcw,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  BookOpen,
  Code2,
  CheckCircle2
} from "lucide-react";
import { CodeClassroom } from "@/components/CodeClassroom";
import { trpc } from "@/lib/trpc";
import type { QwenParams, AnnotationResult, RequestSnapshot } from "@shared/types";
import { cn } from "@/lib/utils";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

// 标注任务类型
function getPrompt(snapshot: RequestSnapshot | null, index: number): string | undefined {
  const messages = snapshot?.body.messages;
  if (Array.isArray(messages) && typeof messages[index]?.content === "string") return messages[index].content;
}

const taskTypes = [
  { value: "sentiment", label: "情感分析", description: "分析文本的情感倾向" },
  { value: "ner", label: "命名实体识别", description: "识别人名、地名、组织等" },
  { value: "classification", label: "文本分类", description: "对文本进行分类" },
  { value: "extraction", label: "信息抽取", description: "抽取关键信息" },
];

// 参数定义
const parameterDefinitions = {
  temperature: {
    name: "Temperature",
    description: "控制输出的随机性。值越低，输出越确定；值越高，输出越多样。",
    min: 0,
    max: 2,
    step: 0.1,
    default: 0.7,
    detailedExplanation: "Temperature（温度）是控制 LLM 输出随机性的核心参数。当 temperature=0 时，模型总是选择概率最高的下一个词，输出最确定；当 temperature=1 时，按照原始概率分布采样；当 temperature>1 时，分布变得更平坦，增加了选择低概率词的机会。对于标注任务，建议使用较低的温度（0.1-0.5）以获得一致的结果。"
  },
  top_p: {
    name: "Top P",
    description: "核采样参数，只从累计概率达到 P 的词中采样。",
    min: 0,
    max: 1,
    step: 0.05,
    default: 0.9,
    detailedExplanation: "Top-P（核采样）是另一种控制输出多样性的方法。它只考虑累计概率达到 P 值的最可能的词。例如，top_p=0.9 意味着只从累计概率达到 90% 的词中采样。通常建议只调整 temperature 或 top_p 其中之一，同时调整可能导致不可预测的结果。"
  },
  max_tokens: {
    name: "Max Tokens",
    description: "限制生成的最大 token 数量。",
    min: 1,
    max: 4096,
    step: 64,
    default: 1024,
    detailedExplanation: "Max Tokens 限制模型生成的最大长度。一个 token 大约是 0.75 个英文单词或 0.5 个中文字符。设置合适的 max_tokens 可以控制输出长度和 API 成本。对于标注任务，通常 512-2048 就足够了。"
  },
  top_k: {
    name: "Top K",
    description: "只从概率最高的 K 个词中采样。",
    min: 1,
    max: 100,
    step: 1,
    default: 50,
    detailedExplanation: "Top-K 采样只考虑概率最高的 K 个候选词。与 Top-P 不同，它使用固定数量而非动态概率阈值。较小的 K 值使输出更确定，较大的 K 值增加多样性。"
  },
  repetition_penalty: {
    name: "Repetition Penalty",
    description: "重复惩罚，降低重复内容的概率。",
    min: 1,
    max: 2,
    step: 0.05,
    default: 1.1,
    detailedExplanation: "Repetition Penalty（重复惩罚）用于减少输出中的重复内容。值为 1 表示不惩罚，值越大，模型越不倾向于重复已生成的内容。对于长文本生成，适当的重复惩罚（1.1-1.3）可以提高输出质量。"
  },
};

export default function TextLab() {
  // 文本输入状态
  const [textInputs, setTextInputs] = useState<string[]>([""]);
  const [selectedTask, setSelectedTask] = useState("sentiment");
  
  // 参数状态
  const [params, setParams] = useState<QwenParams>({
    temperature: 0.7,
    top_p: 0.9,
    max_tokens: 1024,
  });
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [selectedParamKey, setSelectedParamKey] = useState<string | null>(null);
  
  // 结果状态
  const [results, setResults] = useState<AnnotationResult[]>([]);
  const [requestSnapshot, setRequestSnapshot] = useState<RequestSnapshot | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const available = trpc.text.available.useQuery();
  const annotateMutation = trpc.text.annotate.useMutation();

  // 添加文本输入框
  const addTextInput = () => {
    if (textInputs.length < 10) {
      setTextInputs([...textInputs, ""]);
    }
  };

  // 删除文本输入框
  const removeTextInput = (index: number) => {
    if (textInputs.length > 1) {
      setTextInputs(textInputs.filter((_, i) => i !== index));
    }
  };

  // 更新文本
  const updateText = (index: number, value: string) => {
    const newInputs = [...textInputs];
    newInputs[index] = value;
    setTextInputs(newInputs);
  };

  // 重置参数
  const resetParams = () => {
    setParams({
      temperature: 0.7,
      top_p: 0.9,
      max_tokens: 1024,
    });
    toast.success("参数已重置为默认值");
  };

  // 执行标注
  const handleAnnotate = useCallback(async () => {
    const texts = textInputs.filter(t => t.trim());
    if (texts.length === 0) {
      toast.error("请输入至少一条要标注的文本");
      return;
    }

    setIsLoading(true);
    try {
      const promptTemplate = selectedTask === "sentiment" 
        ? "请分析以下文本的情感倾向（正面/负面/中性），并给出理由：\n\n{text}"
        : selectedTask === "ner"
        ? "请识别以下文本中的命名实体（人名、地名、组织名等），并给出理由：\n\n{text}"
        : selectedTask === "classification"
        ? "请对以下文本进行分类，并给出理由：\n\n{text}"
        : "请从以下文本中抽取关键信息（人名、地点、时间、事件等），并给出理由：\n\n{text}";

      const response = await annotateMutation.mutateAsync({
        texts,
        model: "qwen-plus",
        params,
        taskType: (selectedTask === "ner" ? "extraction" : selectedTask) as "sentiment" | "classification" | "extraction" | "custom",
        promptTemplate,
      });

      setResults(response.results);
      setRequestSnapshot(response.requestSnapshot);
      toast.success(`成功标注 ${response.results.length} 条文本`);
    } catch (error) {
      console.error("Annotation error:", error);
      toast.error("标注失败，请检查网络连接或稍后重试");
    } finally {
      setIsLoading(false);
    }
  }, [textInputs, selectedTask, params, annotateMutation]);

  const selectedParam = selectedParamKey ? parameterDefinitions[selectedParamKey as keyof typeof parameterDefinitions] : null;

  return (
    <div className="space-y-6">
      {/* 页面标题 */}
      <div>
        <h1 className="text-2xl font-bold">文本标注实验台</h1>
        <p className="text-muted-foreground">
          {available.data ? "标注会将输入发送到已配置的模型服务，请使用非敏感样例。" :
            "当前仅预览代码。在线标注需要服务端配置 BUILT_IN_FORGE_API_KEY。"}
          <a href="/learn" className="underline ml-2">无需密钥，开始练习</a>
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* 左侧：参数控制台 */}
        <div className="lg:col-span-3 space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">参数控制台</CardTitle>
              <CardDescription>调整 Qwen 生成参数</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Temperature */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium">Temperature</span>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <HelpCircle 
                          className={cn(
                            "h-4 w-4 cursor-pointer transition-colors",
                            selectedParamKey === "temperature" ? "text-primary" : "text-muted-foreground hover:text-foreground"
                          )}
                          onClick={() => setSelectedParamKey(selectedParamKey === "temperature" ? null : "temperature")}
                        />
                      </TooltipTrigger>
                      <TooltipContent>点击查看详细解释</TooltipContent>
                    </Tooltip>
                  </div>
                  <span className="text-sm text-muted-foreground">{params.temperature}</span>
                </div>
                <Slider
                  value={[params.temperature ?? 0.7]}
                  onValueChange={([v]) => setParams({ ...params, temperature: v })}
                  min={0}
                  max={2}
                  step={0.1}
                  className="w-full"
                />
              </div>

              {/* Top P */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium">Top P</span>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <HelpCircle 
                          className={cn(
                            "h-4 w-4 cursor-pointer transition-colors",
                            selectedParamKey === "top_p" ? "text-primary" : "text-muted-foreground hover:text-foreground"
                          )}
                          onClick={() => setSelectedParamKey(selectedParamKey === "top_p" ? null : "top_p")}
                        />
                      </TooltipTrigger>
                      <TooltipContent>点击查看详细解释</TooltipContent>
                    </Tooltip>
                  </div>
                  <span className="text-sm text-muted-foreground">{params.top_p}</span>
                </div>
                <Slider
                  value={[params.top_p ?? 0.9]}
                  onValueChange={([v]) => setParams({ ...params, top_p: v })}
                  min={0}
                  max={1}
                  step={0.05}
                  className="w-full"
                />
              </div>

              {/* Max Tokens */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium">Max Tokens</span>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <HelpCircle 
                          className={cn(
                            "h-4 w-4 cursor-pointer transition-colors",
                            selectedParamKey === "max_tokens" ? "text-primary" : "text-muted-foreground hover:text-foreground"
                          )}
                          onClick={() => setSelectedParamKey(selectedParamKey === "max_tokens" ? null : "max_tokens")}
                        />
                      </TooltipTrigger>
                      <TooltipContent>点击查看详细解释</TooltipContent>
                    </Tooltip>
                  </div>
                  <span className="text-sm text-muted-foreground">{params.max_tokens}</span>
                </div>
                <Slider
                  value={[params.max_tokens || 1024]}
                  onValueChange={([v]) => setParams({ ...params, max_tokens: v })}
                  min={64}
                  max={4096}
                  step={64}
                  className="w-full"
                />
              </div>

              {/* 高级参数 */}
              <Collapsible open={showAdvanced} onOpenChange={setShowAdvanced}>
                <CollapsibleTrigger asChild>
                  <Button variant="ghost" size="sm" className="w-full justify-between">
                    高级参数
                    {showAdvanced ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                  </Button>
                </CollapsibleTrigger>
                <CollapsibleContent className="space-y-4 pt-4">
                  {/* Top K */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium">Top K</span>
                        <HelpCircle 
                          className={cn(
                            "h-4 w-4 cursor-pointer transition-colors",
                            selectedParamKey === "top_k" ? "text-primary" : "text-muted-foreground hover:text-foreground"
                          )}
                          onClick={() => setSelectedParamKey(selectedParamKey === "top_k" ? null : "top_k")}
                        />
                      </div>
                      <span className="text-sm text-muted-foreground">{params.top_k || 50}</span>
                    </div>
                    <Slider
                      value={[params.top_k || 50]}
                      onValueChange={([v]) => setParams({ ...params, top_k: v })}
                      min={1}
                      max={100}
                      step={1}
                      className="w-full"
                    />
                  </div>

                  {/* Repetition Penalty */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium">Repetition Penalty</span>
                        <HelpCircle 
                          className={cn(
                            "h-4 w-4 cursor-pointer transition-colors",
                            selectedParamKey === "repetition_penalty" ? "text-primary" : "text-muted-foreground hover:text-foreground"
                          )}
                          onClick={() => setSelectedParamKey(selectedParamKey === "repetition_penalty" ? null : "repetition_penalty")}
                        />
                      </div>
                      <span className="text-sm text-muted-foreground">{params.repetition_penalty || 1.1}</span>
                    </div>
                    <Slider
                      value={[params.repetition_penalty || 1.1]}
                      onValueChange={([v]) => setParams({ ...params, repetition_penalty: v })}
                      min={1}
                      max={2}
                      step={0.05}
                      className="w-full"
                    />
                  </div>
                </CollapsibleContent>
              </Collapsible>

              {/* 重置按钮 */}
              <Button variant="outline" size="sm" className="w-full" onClick={resetParams}>
                <RotateCcw className="h-4 w-4 mr-2" />
                重置为默认值
              </Button>
            </CardContent>
          </Card>

          {/* 标注任务选择 */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">标注任务</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-2">
                {taskTypes.map((task) => (
                  <Button
                    key={task.value}
                    variant={selectedTask === task.value ? "default" : "outline"}
                    size="sm"
                    className="justify-start"
                    onClick={() => setSelectedTask(task.value)}
                  >
                    {task.label}
                  </Button>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* 中间：输入和结果 */}
        <div className="lg:col-span-5 min-w-0 space-y-4">
          {/* 文本输入 */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">输入文本</CardTitle>
                <Button variant="ghost" size="sm" onClick={addTextInput} disabled={textInputs.length >= 10}>
                  <Plus className="h-4 w-4 mr-1" />
                  添加
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {textInputs.map((text, index) => (
                <div key={index} className="flex gap-2">
                  <Textarea
                    value={text}
                    onChange={(e) => updateText(index, e.target.value)}
                    placeholder={`输入第 ${index + 1} 条文本...`}
                    className="min-h-[80px] resize-none"
                  />
                  {textInputs.length > 1 && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="shrink-0"
                      onClick={() => removeTextInput(index)}
                    >
                      <Trash2 className="h-4 w-4 text-muted-foreground" />
                    </Button>
                  )}
                </div>
              ))}
              <Button className="w-full" onClick={handleAnnotate} disabled={isLoading || !available.data}>
                {isLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                ) : (
                  <Play className="h-4 w-4 mr-2" />
                )}
                开始标注
              </Button>
            </CardContent>
          </Card>

          {/* 实时代码 */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Code2 className="h-4 w-4" />
                实时代码
              </CardTitle>
              <CardDescription>
                代码随参数变化。运行后使用上次请求的提示词，截图或分享前请检查文本。
              </CardDescription>
            </CardHeader>
            <CardContent>
              <CodeClassroom
                params={params}
                requestSnapshot={requestSnapshot || undefined}
                systemPrompt={getPrompt(requestSnapshot, 0) ?? "你是一个专业的文本标注助手。请严格按照JSON格式输出标注结果。"}
                userPrompt={getPrompt(requestSnapshot, 1) ?? `请分析以下文本的${selectedTask === 'sentiment' ? '情感倾向' : selectedTask === 'ner' ? '命名实体' : selectedTask === 'classification' ? '分类' : '关键信息'}：\n${textInputs.join('\n---\n')}`}
                className="border-0 shadow-none"
              />
            </CardContent>
          </Card>
        </div>

        {/* 右侧：参数详情和结果 */}
        <div className="lg:col-span-4 space-y-4">
          {/* 参数详情面板 */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <HelpCircle className="h-4 w-4" />
                参数详解
              </CardTitle>
            </CardHeader>
            <CardContent>
              {selectedParam ? (
                <div className="space-y-3">
                  <div className="p-3 rounded-lg bg-primary/5 border border-primary/20">
                    <h4 className="font-medium">{selectedParam.name}</h4>
                    <p className="text-sm text-muted-foreground mt-1">{selectedParam.description}</p>
                  </div>
                  <div className="text-sm text-muted-foreground leading-relaxed">
                    {selectedParam.detailedExplanation}
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-xs">
                    <div className="p-2 rounded bg-muted text-center">
                      <p className="text-muted-foreground">最小值</p>
                      <p className="font-medium">{selectedParam.min}</p>
                    </div>
                    <div className="p-2 rounded bg-muted text-center">
                      <p className="text-muted-foreground">最大值</p>
                      <p className="font-medium">{selectedParam.max}</p>
                    </div>
                    <div className="p-2 rounded bg-muted text-center">
                      <p className="text-muted-foreground">默认值</p>
                      <p className="font-medium">{selectedParam.default}</p>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <HelpCircle className="h-8 w-8 mx-auto mb-2 opacity-30" />
                  <p className="text-sm">点击左侧任意参数</p>
                  <p className="text-xs">查看详细解释和示例</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* 标注结果 */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4" />
                标注结果
                {results.length > 0 && (
                  <Badge variant="secondary" className="ml-2">
                    {results.length} 条
                  </Badge>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {results.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <FileText className="h-8 w-8 mx-auto mb-2 opacity-30" />
                  <p className="text-sm">点击"开始标注"开始</p>
                  <p className="text-xs">结果将显示在这里</p>
                </div>
              ) : (
                <ScrollArea className="h-[300px]">
                  <div className="space-y-3">
                    {results.map((result, index) => (
                      <div key={index} className="p-3 rounded-lg border bg-card">
                        <p className="text-sm mb-2 line-clamp-2">{result.originalText}</p>
                        <div className="flex flex-wrap gap-1 mb-2">
                          {result.labels.map((label, i) => (
                            <Badge key={i} variant="default" className="text-xs">
                              {label}
                            </Badge>
                          ))}
                          {result.confidence !== undefined && (
                            <Badge variant="outline" className="text-xs">
                              置信度: {(result.confidence * 100).toFixed(0)}%
                            </Badge>
                          )}
                        </div>
                        {result.reason && (
                          <p className="text-xs text-muted-foreground">
                            {result.reason}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
