import { useState, useCallback, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { 
  GraduationCap, 
  Brain, 
  Code2, 
  Zap,
  Trophy,
  Target,
  Lightbulb,
  CheckCircle2,
  XCircle,
  ArrowRight,
  RefreshCw,
  Loader2,
  BookOpen,
  Sparkles
} from "lucide-react";
import { cn } from "@/lib/utils";
import { trpc } from "@/lib/trpc";

// 知识点主题
const topics = [
  { id: "httpBasics", name: "HTTP 基础", icon: Zap, color: "text-blue-500" },
  { id: "qwenParams", name: "Qwen 参数", icon: Brain, color: "text-purple-500" },
  { id: "textAnnotation", name: "文本标注", icon: Target, color: "text-green-500" },
  { id: "codeStructure", name: "代码结构", icon: Code2, color: "text-orange-500" },
  { id: "loraBasics", name: "LoRA 基础", icon: Sparkles, color: "text-pink-500" },
  { id: "promptEngineering", name: "提示工程", icon: Lightbulb, color: "text-yellow-500" },
];

// 题目类型
const quizTypes = [
  { id: "multiple_choice", name: "选择题", description: "从选项中选择正确答案" },
  { id: "code_fill", name: "代码填空", description: "补全代码中的关键部分" },
  { id: "code_fix", name: "代码纠错", description: "找出并修复代码中的错误" },
  { id: "concept_explain", name: "概念解释", description: "用自己的话解释概念" },
];

interface Quiz {
  id: string;
  type: string;
  topic: string;
  difficulty: "easy" | "medium" | "hard";
  question: string;
  codeSnippet?: string;
  options?: string[];
  hints?: string[];
  correctAnswer?: string;
}

interface LearningState {
  mastery: Record<string, number>;
  totalQuizzes: number;
  correctAnswers: number;
  lastQuizTime: number | null;
  recentTopics: string[];
  weakPoints: string[];
}

interface EvaluationResult {
  isCorrect: boolean;
  score: number;
  feedback: string;
  correctAnswer: string;
  explanation: string;
  encouragement: string;
  masteryUpdates: Record<string, number>;
}

import Practice from "./Practice";

export default function LearningCenter() {
  const me = trpc.auth.me.useQuery(undefined, { retry: false });
  if (!me.data) return <Practice />;
  return <AdaptiveCenter />;
}

function AdaptiveCenter() {
  const [learningState, setLearningState] = useState<LearningState | null>(null);
  const [currentQuiz, setCurrentQuiz] = useState<Quiz | null>(null);
  const [userAnswer, setUserAnswer] = useState("");
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [evaluation, setEvaluation] = useState<EvaluationResult | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [showHints, setShowHints] = useState(false);
  const [preferredTopic, setPreferredTopic] = useState<string | null>(null);
  const [preferredType, setPreferredType] = useState<string | null>(null);

  const getStateMutation = trpc.engine.getState.useQuery(undefined, {
    enabled: false,
    retry: false,
  });
  const generateQuizMutation = trpc.engine.generateQuestion.useMutation();
  const evaluateAnswerMutation = trpc.engine.submitAnswer.useMutation();

  // 初始化学习状态
  useEffect(() => {
    // 使用本地状态作为默认值
    setLearningState({
      mastery: {
        httpBasics: 0.3,
        qwenParams: 0.2,
        textAnnotation: 0.4,
        codeStructure: 0.25,
        loraBasics: 0.1,
        promptEngineering: 0.35,
      },
      totalQuizzes: 0,
      correctAnswers: 0,
      lastQuizTime: null,
      recentTopics: [],
      weakPoints: ["loraBasics", "qwenParams"],
    });
  }, []);

  // 生成新题目
  const handleGenerateQuiz = useCallback(async () => {
    setIsGenerating(true);
    setEvaluation(null);
    setUserAnswer("");
    setSelectedOption(null);
    setShowHints(false);

    try {
      const response = await generateQuizMutation.mutateAsync({
        topic: preferredTopic || undefined,
        type: preferredType as "code_fill" | "code_fix" | "multiple_choice" | "concept_explain" | undefined,
      });
      setCurrentQuiz(response.quiz);
    } catch (error) {
      console.error("Generate quiz error:", error);
      // 使用本地题库作为后备
      setCurrentQuiz(getLocalQuiz(preferredTopic, preferredType));
    } finally {
      setIsGenerating(false);
    }
  }, [preferredTopic, preferredType, generateQuizMutation]);

  // 提交答案
  const handleSubmitAnswer = useCallback(async () => {
    if (!currentQuiz) return;
    
    const answer = currentQuiz.type === "multiple_choice" ? selectedOption : userAnswer;
    if (!answer?.trim()) {
      toast.error("请输入你的答案");
      return;
    }

    setIsEvaluating(true);
    try {
      const response = await evaluateAnswerMutation.mutateAsync({
        quizId: currentQuiz.id,
        quizType: currentQuiz.type,
        topic: currentQuiz.topic,
        difficulty: currentQuiz.difficulty,
        question: currentQuiz.question,
        userAnswer: answer,
        correctAnswer: currentQuiz.correctAnswer,
      });
      setEvaluation(response);

      // 更新本地学习状态
      if (learningState) {
        const newMastery = { ...learningState.mastery };
        for (const [key, delta] of Object.entries(response.masteryUpdates)) {
          if (key in newMastery) {
            newMastery[key] = Math.max(0, Math.min(1, newMastery[key] + (delta as number)));
          }
        }
        setLearningState({
          ...learningState,
          mastery: newMastery,
          totalQuizzes: learningState.totalQuizzes + 1,
          correctAnswers: learningState.correctAnswers + (response.isCorrect ? 1 : 0),
        });
      }

      if (response.isCorrect) {
        toast.success("回答正确！");
      } else {
        toast.info("继续加油！");
      }
    } catch (error) {
      console.error("Evaluate error:", error);
      // 本地评估
      const isCorrect = currentQuiz.correctAnswer 
        ? answer.toLowerCase().includes(currentQuiz.correctAnswer.toLowerCase())
        : answer.length > 10;
      
      setEvaluation({
        isCorrect,
        score: isCorrect ? 100 : 30,
        feedback: isCorrect ? "回答正确！" : "答案不太对，请参考正确答案。",
        correctAnswer: currentQuiz.correctAnswer || "请参考相关文档",
        explanation: "这道题考察的是对 LLM API 的理解。",
        encouragement: "继续加油！每一次练习都是进步。",
        masteryUpdates: {},
      });
    } finally {
      setIsEvaluating(false);
    }
  }, [currentQuiz, selectedOption, userAnswer, learningState, evaluateAnswerMutation]);

  // 计算总体掌握度
  const overallMastery = learningState 
    ? Object.values(learningState.mastery).reduce((a, b) => a + b, 0) / Object.keys(learningState.mastery).length
    : 0;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* 左侧：学习状态 */}
        <div className="lg:col-span-3 space-y-4">
          {/* 总体进度 */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Trophy className="h-4 w-4 text-yellow-500" />
                学习进度
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="text-center">
                <div className="text-4xl font-bold text-primary">
                  {Math.round(overallMastery * 100)}%
                </div>
                <p className="text-sm text-muted-foreground mt-1">总体掌握度</p>
              </div>
              <Progress value={overallMastery * 100} className="h-2" />
              {learningState && (
                <div className="grid grid-cols-2 gap-2 text-center">
                  <div className="p-2 rounded bg-muted/50">
                    <p className="text-lg font-bold">{learningState.totalQuizzes}</p>
                    <p className="text-xs text-muted-foreground">已完成</p>
                  </div>
                  <div className="p-2 rounded bg-muted/50">
                    <p className="text-lg font-bold">
                      {learningState.totalQuizzes > 0 
                        ? Math.round(learningState.correctAnswers / learningState.totalQuizzes * 100) 
                        : 0}%
                    </p>
                    <p className="text-xs text-muted-foreground">正确率</p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* 知识点掌握度 */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Brain className="h-4 w-4" />
                知识点掌握
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {topics.map(topic => {
                  const mastery = learningState?.mastery[topic.id] || 0;
                  const Icon = topic.icon;
                  return (
                    <div 
                      key={topic.id}
                      className={cn(
                        "p-2 rounded-lg border cursor-pointer transition-all",
                        preferredTopic === topic.id 
                          ? "border-primary bg-primary/5" 
                          : "hover:border-border hover:bg-muted/50"
                      )}
                      onClick={() => setPreferredTopic(preferredTopic === topic.id ? null : topic.id)}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <div className="flex items-center gap-2">
                          <Icon className={cn("h-4 w-4", topic.color)} />
                          <span className="text-sm font-medium">{topic.name}</span>
                        </div>
                        <span className="text-xs text-muted-foreground">
                          {Math.round(mastery * 100)}%
                        </span>
                      </div>
                      <Progress value={mastery * 100} className="h-1.5" />
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          {/* 题目类型选择 */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <BookOpen className="h-4 w-4" />
                题目类型
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {quizTypes.map(type => (
                  <div
                    key={type.id}
                    className={cn(
                      "p-2 rounded-lg border cursor-pointer transition-all",
                      preferredType === type.id 
                        ? "border-primary bg-primary/5" 
                        : "hover:border-border hover:bg-muted/50"
                    )}
                    onClick={() => setPreferredType(preferredType === type.id ? null : type.id)}
                  >
                    <p className="text-sm font-medium">{type.name}</p>
                    <p className="text-xs text-muted-foreground">{type.description}</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* 中间：练习区域 */}
        <div className="lg:col-span-6 space-y-4">
          {/* 题目卡片 */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base flex items-center gap-2">
                  <GraduationCap className="h-4 w-4" />
                  练习题
                </CardTitle>
                <Button onClick={handleGenerateQuiz} disabled={isGenerating} size="sm">
                  {isGenerating ? (
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  ) : (
                    <RefreshCw className="h-4 w-4 mr-2" />
                  )}
                  {currentQuiz ? "换一题" : "开始练习"}
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {!currentQuiz ? (
                <div className="flex flex-col items-center justify-center py-16 text-center">
                  <div className="bg-muted/50 p-6 rounded-full mb-6">
                    <GraduationCap className="h-12 w-12 text-muted-foreground" />
                  </div>
                  <h3 className="text-lg font-semibold mb-2">准备好开始学习了吗？</h3>
                  <p className="text-muted-foreground max-w-md mb-6">
                    点击上方按钮生成练习题，系统会根据你的学习进度智能推荐题目。
                  </p>
                  <div className="flex flex-wrap gap-2 justify-center">
                    {preferredTopic && (
                      <Badge variant="secondary">
                        主题: {topics.find(t => t.id === preferredTopic)?.name}
                      </Badge>
                    )}
                    {preferredType && (
                      <Badge variant="secondary">
                        类型: {quizTypes.find(t => t.id === preferredType)?.name}
                      </Badge>
                    )}
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* 题目信息 */}
                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge variant="outline">{currentQuiz.topic}</Badge>
                    <Badge 
                      variant={
                        currentQuiz.difficulty === "easy" ? "secondary" :
                        currentQuiz.difficulty === "medium" ? "default" : "destructive"
                      }
                    >
                      {currentQuiz.difficulty === "easy" ? "简单" :
                       currentQuiz.difficulty === "medium" ? "中等" : "困难"}
                    </Badge>
                    <Badge variant="outline">
                      {quizTypes.find(t => t.id === currentQuiz.type)?.name}
                    </Badge>
                  </div>

                  {/* 题目内容 */}
                  <div className="p-4 rounded-lg bg-muted/30 border">
                    <p className="text-base leading-relaxed">{currentQuiz.question}</p>
                  </div>

                  {/* 代码片段 */}
                  {currentQuiz.codeSnippet && (
                    <div className="p-4 rounded-lg bg-[#1e1e2e] overflow-x-auto">
                      <pre className="text-sm font-mono text-[#cdd6f4]">
                        {currentQuiz.codeSnippet}
                      </pre>
                    </div>
                  )}

                  {/* 选项（选择题） */}
                  {currentQuiz.type === "multiple_choice" && currentQuiz.options && (
                    <RadioGroup 
                      value={selectedOption || ""} 
                      onValueChange={setSelectedOption}
                      disabled={!!evaluation}
                    >
                      <div className="space-y-2">
                        {currentQuiz.options.map((option, i) => (
                          <div 
                            key={i}
                            className={cn(
                              "flex items-center space-x-3 p-3 rounded-lg border transition-all",
                              selectedOption === option && !evaluation && "border-primary bg-primary/5",
                              evaluation && option === evaluation.correctAnswer && "border-green-500 bg-green-500/10",
                              evaluation && selectedOption === option && !evaluation.isCorrect && "border-red-500 bg-red-500/10"
                            )}
                          >
                            <RadioGroupItem value={option} id={`option-${i}`} />
                            <Label htmlFor={`option-${i}`} className="flex-1 cursor-pointer">
                              {option}
                            </Label>
                            {evaluation && option === evaluation.correctAnswer && (
                              <CheckCircle2 className="h-4 w-4 text-green-500" />
                            )}
                            {evaluation && selectedOption === option && !evaluation.isCorrect && (
                              <XCircle className="h-4 w-4 text-red-500" />
                            )}
                          </div>
                        ))}
                      </div>
                    </RadioGroup>
                  )}

                  {/* 文本输入（非选择题） */}
                  {currentQuiz.type !== "multiple_choice" && (
                    <Textarea
                      value={userAnswer}
                      onChange={(e) => setUserAnswer(e.target.value)}
                      placeholder="在这里输入你的答案..."
                      className="min-h-[120px]"
                      disabled={!!evaluation}
                    />
                  )}

                  {/* 提示 */}
                  {currentQuiz.hints && currentQuiz.hints.length > 0 && !evaluation && (
                    <div>
                      <Button 
                        variant="ghost" 
                        size="sm" 
                        onClick={() => setShowHints(!showHints)}
                      >
                        <Lightbulb className="h-4 w-4 mr-2" />
                        {showHints ? "隐藏提示" : "显示提示"}
                      </Button>
                      {showHints && (
                        <div className="mt-2 p-3 rounded-lg bg-yellow-500/10 border border-yellow-500/20">
                          <ul className="text-sm space-y-1">
                            {currentQuiz.hints.map((hint, i) => (
                              <li key={i} className="flex items-start gap-2">
                                <span className="text-yellow-500">💡</span>
                                {hint}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  )}

                  {/* 提交按钮 */}
                  {!evaluation && (
                    <Button 
                      onClick={handleSubmitAnswer} 
                      disabled={isEvaluating || (!selectedOption && !userAnswer.trim())}
                      className="w-full"
                    >
                      {isEvaluating ? (
                        <Loader2 className="h-4 w-4 animate-spin mr-2" />
                      ) : (
                        <ArrowRight className="h-4 w-4 mr-2" />
                      )}
                      提交答案
                    </Button>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          {/* 评估结果 */}
          {evaluation && (
            <Card className={cn(
              "border-2",
              evaluation.isCorrect ? "border-green-500" : "border-orange-500"
            )}>
              <CardHeader className="pb-3">
                <CardTitle className={cn(
                  "text-base flex items-center gap-2",
                  evaluation.isCorrect ? "text-green-600" : "text-orange-600"
                )}>
                  {evaluation.isCorrect ? (
                    <CheckCircle2 className="h-5 w-5" />
                  ) : (
                    <XCircle className="h-5 w-5" />
                  )}
                  {evaluation.isCorrect ? "回答正确！" : "继续努力！"}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center gap-4">
                  <div className="text-center">
                    <div className={cn(
                      "text-3xl font-bold",
                      evaluation.score >= 80 ? "text-green-600" : 
                      evaluation.score >= 60 ? "text-yellow-600" : "text-red-600"
                    )}>
                      {evaluation.score}
                    </div>
                    <p className="text-xs text-muted-foreground">得分</p>
                  </div>
                  <div className="flex-1">
                    <p className="text-sm">{evaluation.feedback}</p>
                  </div>
                </div>

                {!evaluation.isCorrect && (
                  <div className="p-3 rounded-lg bg-muted/50">
                    <p className="text-sm font-medium mb-1">正确答案：</p>
                    <p className="text-sm text-muted-foreground">{evaluation.correctAnswer}</p>
                  </div>
                )}

                <div className="p-3 rounded-lg bg-blue-500/10 border border-blue-500/20">
                  <p className="text-sm font-medium mb-1 text-blue-600">知识点讲解：</p>
                  <p className="text-sm text-muted-foreground">{evaluation.explanation}</p>
                </div>

                <p className="text-sm text-center italic text-muted-foreground">
                  {evaluation.encouragement}
                </p>

                <Button onClick={handleGenerateQuiz} className="w-full">
                  <RefreshCw className="h-4 w-4 mr-2" />
                  继续练习
                </Button>
              </CardContent>
            </Card>
          )}
        </div>

        {/* 右侧：学习建议 */}
        <div className="lg:col-span-3 space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Lightbulb className="h-4 w-4 text-yellow-500" />
                学习建议
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {learningState?.weakPoints && learningState.weakPoints.length > 0 ? (
                  <>
                    <p className="text-sm text-muted-foreground">
                      根据你的学习情况，建议重点关注以下知识点：
                    </p>
                    {learningState.weakPoints.map(point => {
                      const topic = topics.find(t => t.id === point);
                      if (!topic) return null;
                      const Icon = topic.icon;
                      return (
                        <div 
                          key={point}
                          className="p-3 rounded-lg border bg-orange-500/5 border-orange-500/20"
                        >
                          <div className="flex items-center gap-2 mb-1">
                            <Icon className={cn("h-4 w-4", topic.color)} />
                            <span className="text-sm font-medium">{topic.name}</span>
                          </div>
                          <p className="text-xs text-muted-foreground">
                            当前掌握度较低，建议多做相关练习
                          </p>
                        </div>
                      );
                    })}
                  </>
                ) : (
                  <p className="text-sm text-muted-foreground text-center py-4">
                    开始练习后，系统会根据你的表现给出个性化建议
                  </p>
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Target className="h-4 w-4" />
                学习目标
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <div className="p-3 rounded-lg border">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm">今日练习</span>
                    <span className="text-sm font-medium">
                      {learningState?.totalQuizzes || 0} / 10
                    </span>
                  </div>
                  <Progress value={(learningState?.totalQuizzes || 0) * 10} className="h-1.5" />
                </div>
                <div className="p-3 rounded-lg border">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm">总体掌握</span>
                    <span className="text-sm font-medium">
                      {Math.round(overallMastery * 100)}% / 80%
                    </span>
                  </div>
                  <Progress value={overallMastery * 100 / 0.8} className="h-1.5" />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

// 本地题库（作为后备）
function getLocalQuiz(topic: string | null, type: string | null): Quiz {
  const localQuizzes: Quiz[] = [
    {
      id: `local_${Date.now()}`,
      type: "multiple_choice",
      topic: "qwenParams",
      difficulty: "easy",
      question: "在调用 Qwen API 时，哪个参数用于控制输出的随机性？",
      options: ["max_tokens", "temperature", "top_k", "model"],
      hints: ["这个参数的值越高，输出越随机"],
      correctAnswer: "temperature"
    },
    {
      id: `local_${Date.now()}`,
      type: "multiple_choice",
      topic: "httpBasics",
      difficulty: "easy",
      question: "HTTP POST 请求通常用于什么目的？",
      options: ["获取资源", "提交数据", "删除资源", "更新部分资源"],
      hints: ["想想我们调用 API 时是在做什么"],
      correctAnswer: "提交数据"
    },
    {
      id: `local_${Date.now()}`,
      type: "code_fill",
      topic: "codeStructure",
      difficulty: "medium",
      question: "请补全以下代码，使其能正确设置 API 请求的认证头：",
      codeSnippet: `headers = {
    "Authorization": "_____ " + API_KEY,
    "Content-Type": "application/json"
}`,
      hints: ["这是一种常见的 HTTP 认证方案", "以 B 开头"],
      correctAnswer: "Bearer"
    },
    {
      id: `local_${Date.now()}`,
      type: "concept_explain",
      topic: "loraBasics",
      difficulty: "medium",
      question: "请用自己的话解释 LoRA（Low-Rank Adaptation）的核心思想是什么？",
      hints: ["想想为什么叫低秩", "考虑参数效率"],
      correctAnswer: "LoRA 通过将权重更新分解为两个低秩矩阵的乘积来实现高效微调"
    },
  ];

  // 根据偏好筛选
  let filtered = localQuizzes;
  if (topic) {
    const topicFiltered = localQuizzes.filter(q => q.topic === topic);
    if (topicFiltered.length > 0) filtered = topicFiltered;
  }
  if (type) {
    const typeFiltered = filtered.filter(q => q.type === type);
    if (typeFiltered.length > 0) filtered = typeFiltered;
  }

  // 随机选择
  return filtered[Math.floor(Math.random() * filtered.length)];
}
