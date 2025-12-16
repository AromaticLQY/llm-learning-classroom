import { useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { toast } from "sonner";
import { 
  FileText, 
  Mic, 
  Brain, 
  GraduationCap, 
  Play, 
  Loader2,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  ChevronRight,
  BookOpen
} from "lucide-react";
import { ParamConsole, ParamDetailPanel, parametersMeta } from "@/components/ParamConsole";
import { CodeClassroom } from "@/components/CodeClassroom";
import { trpc } from "@/lib/trpc";
import type { QwenParams, QwenParamMeta, AnnotationResult, RequestSnapshot } from "@shared/types";

// 标注任务类型
const taskTypes = [
  { value: "sentiment", label: "情感分析", description: "分析文本的情感倾向" },
  { value: "classification", label: "文本分类", description: "对文本进行分类" },
  { value: "extraction", label: "信息抽取", description: "从文本中抽取关键信息" },
  { value: "custom", label: "自定义任务", description: "自定义标注规则" },
];

// 示例文本
const sampleTexts = [
  "这家餐厅的服务态度非常好，菜品也很美味，下次还会再来！",
  "快递太慢了，等了一个星期才到，而且包装还破损了。",
  "今天天气不错，适合出去散步。",
  "新买的手机续航能力很强，拍照效果也超出预期。",
];

export default function Home() {
  const [activeTab, setActiveTab] = useState("text");
  const [inputTexts, setInputTexts] = useState(sampleTexts.join("\n\n"));
  const [taskType, setTaskType] = useState<"sentiment" | "classification" | "extraction" | "custom">("sentiment");
  const [params, setParams] = useState<QwenParams>({
    temperature: 0.3,
    top_p: 0.8,
    max_tokens: 1024,
  });
  const [selectedParam, setSelectedParam] = useState<QwenParamMeta | null>(null);
  const [results, setResults] = useState<AnnotationResult[]>([]);
  const [requestSnapshot, setRequestSnapshot] = useState<RequestSnapshot | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const annotateMutation = trpc.text.annotate.useMutation();

  // 执行标注
  const handleAnnotate = useCallback(async () => {
    const texts = inputTexts.split(/\n\n+/).filter(t => t.trim());
    if (texts.length === 0) {
      toast.error("请输入要标注的文本");
      return;
    }

    setIsLoading(true);
    try {
      const promptTemplate = taskType === "sentiment" 
        ? "请分析以下文本的情感倾向（正面/负面/中性），并给出理由：\n\n{text}"
        : taskType === "classification"
        ? "请对以下文本进行分类，并给出理由：\n\n{text}"
        : taskType === "extraction"
        ? "请从以下文本中抽取关键信息（人名、地点、时间、事件等），并给出理由：\n\n{text}"
        : "请分析以下文本：\n\n{text}";

      const response = await annotateMutation.mutateAsync({
        texts,
        model: "qwen-plus",
        params,
        taskType,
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
  }, [inputTexts, taskType, params, annotateMutation]);

  return (
    <div className="min-h-screen bg-background">
      {/* 顶部导航 */}
      <header className="border-b bg-card/50 backdrop-blur-sm sticky top-0 z-50">
        <div className="container flex items-center justify-between h-16">
          <div className="flex items-center gap-3">
            <div className="bg-primary/10 p-2 rounded-lg">
              <Sparkles className="h-6 w-6 text-primary" />
            </div>
            <div>
              <h1 className="font-bold text-lg">LLM 学习教室</h1>
              <p className="text-xs text-muted-foreground">自动化标注 · 参数学习 · 代码实践</p>
            </div>
          </div>
          <nav className="flex items-center gap-2">
            <Button variant="ghost" size="sm">
              <BookOpen className="h-4 w-4 mr-2" />
              文档
            </Button>
          </nav>
        </div>
      </header>

      {/* 主要内容区 */}
      <main className="container py-6">
        {/* 功能选项卡 */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList className="grid w-full max-w-2xl grid-cols-4 mx-auto">
            <TabsTrigger value="text" className="flex items-center gap-2">
              <FileText className="h-4 w-4" />
              <span className="hidden sm:inline">文本标注</span>
            </TabsTrigger>
            <TabsTrigger value="audio" className="flex items-center gap-2">
              <Mic className="h-4 w-4" />
              <span className="hidden sm:inline">音频标注</span>
            </TabsTrigger>
            <TabsTrigger value="lora" className="flex items-center gap-2">
              <Brain className="h-4 w-4" />
              <span className="hidden sm:inline">LoRA 微调</span>
            </TabsTrigger>
            <TabsTrigger value="learn" className="flex items-center gap-2">
              <GraduationCap className="h-4 w-4" />
              <span className="hidden sm:inline">学习中心</span>
            </TabsTrigger>
          </TabsList>

          {/* 文本标注实验台 */}
          <TabsContent value="text" className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* 左侧：输入和参数 */}
              <div className="lg:col-span-4 space-y-4">
                {/* 文本输入 */}
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base flex items-center gap-2">
                      <FileText className="h-4 w-4" />
                      输入文本
                    </CardTitle>
                    <CardDescription>
                      输入要标注的文本，多条文本用空行分隔
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <Textarea
                      value={inputTexts}
                      onChange={(e) => setInputTexts(e.target.value)}
                      placeholder="在这里输入文本..."
                      className="min-h-[200px] resize-none"
                    />
                    <div className="flex items-center gap-3">
                      <Select value={taskType} onValueChange={(v) => setTaskType(v as typeof taskType)}>
                        <SelectTrigger className="flex-1">
                          <SelectValue placeholder="选择任务类型" />
                        </SelectTrigger>
                        <SelectContent>
                          {taskTypes.map(type => (
                            <SelectItem key={type.value} value={type.value}>
                              <div className="flex flex-col">
                                <span>{type.label}</span>
                                <span className="text-xs text-muted-foreground">{type.description}</span>
                              </div>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Button onClick={handleAnnotate} disabled={isLoading}>
                        {isLoading ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Play className="h-4 w-4" />
                        )}
                        <span className="ml-2">执行标注</span>
                      </Button>
                    </div>
                  </CardContent>
                </Card>

                {/* 参数控制台 */}
                <ParamConsole 
                  params={params} 
                  onChange={setParams}
                  onParamSelect={setSelectedParam}
                />
              </div>

              {/* 中间：结果和代码 */}
              <div className="lg:col-span-5 space-y-4">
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
                      <div className="flex flex-col items-center justify-center py-12 text-center">
                        <div className="bg-muted/50 p-4 rounded-full mb-4">
                          <FileText className="h-8 w-8 text-muted-foreground" />
                        </div>
                        <p className="text-muted-foreground">
                          点击"执行标注"开始
                        </p>
                        <p className="text-xs text-muted-foreground mt-1">
                          结果将显示在这里
                        </p>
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

                {/* 代码教室 */}
                <CodeClassroom
                  params={params}
                  requestSnapshot={requestSnapshot || undefined}
                  systemPrompt="你是一个专业的文本标注助手。请严格按照JSON格式输出标注结果。"
                  userPrompt={`请分析以下文本的${taskType === 'sentiment' ? '情感倾向' : taskType === 'classification' ? '分类' : '关键信息'}...`}
                />
              </div>

              {/* 右侧：参数详情 */}
              <div className="lg:col-span-3">
                <ParamDetailPanel param={selectedParam} className="sticky top-24" />
              </div>
            </div>
          </TabsContent>

          {/* 音频标注（占位） */}
          <TabsContent value="audio">
            <Card className="max-w-2xl mx-auto">
              <CardContent className="flex flex-col items-center justify-center py-16">
                <div className="bg-muted/50 p-6 rounded-full mb-6">
                  <Mic className="h-12 w-12 text-muted-foreground" />
                </div>
                <h3 className="text-xl font-semibold mb-2">音频标注实验台</h3>
                <p className="text-muted-foreground text-center max-w-md">
                  上传音频文件，自动转写为文本后进行标注。
                  支持 MP3、WAV 等常见格式。
                </p>
                <Button className="mt-6" variant="outline" onClick={() => toast.info("功能开发中，敬请期待！")}>
                  <Mic className="h-4 w-4 mr-2" />
                  上传音频
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          {/* LoRA 微调（占位） */}
          <TabsContent value="lora">
            <Card className="max-w-2xl mx-auto">
              <CardContent className="flex flex-col items-center justify-center py-16">
                <div className="bg-muted/50 p-6 rounded-full mb-6">
                  <Brain className="h-12 w-12 text-muted-foreground" />
                </div>
                <h3 className="text-xl font-semibold mb-2">LoRA 微调教学</h3>
                <p className="text-muted-foreground text-center max-w-md">
                  通过交互式模拟，学习 LoRA 微调的核心概念和参数调优技巧。
                  无需 GPU，即可体验完整的微调流程。
                </p>
                <Button className="mt-6" variant="outline" onClick={() => toast.info("功能开发中，敬请期待！")}>
                  <Brain className="h-4 w-4 mr-2" />
                  开始学习
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          {/* 学习中心（占位） */}
          <TabsContent value="learn">
            <Card className="max-w-2xl mx-auto">
              <CardContent className="flex flex-col items-center justify-center py-16">
                <div className="bg-muted/50 p-6 rounded-full mb-6">
                  <GraduationCap className="h-12 w-12 text-muted-foreground" />
                </div>
                <h3 className="text-xl font-semibold mb-2">自适应学习中心</h3>
                <p className="text-muted-foreground text-center max-w-md">
                  根据你的学习进度，智能推荐练习题和学习内容。
                  从代码填空到概念理解，全方位提升 LLM 开发能力。
                </p>
                <Button className="mt-6" variant="outline" onClick={() => toast.info("功能开发中，敬请期待！")}>
                  <GraduationCap className="h-4 w-4 mr-2" />
                  开始学习
                </Button>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </main>

      {/* 页脚 */}
      <footer className="border-t py-6 mt-12">
        <div className="container text-center text-sm text-muted-foreground">
          <p>LLM 学习教室 - 让每个人都能掌握大语言模型开发</p>
        </div>
      </footer>
    </div>
  );
}
