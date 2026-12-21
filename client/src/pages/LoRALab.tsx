import { useState, useCallback, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Slider } from "@/components/ui/slider";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Progress } from "@/components/ui/progress";
import { toast } from "sonner";
import { 
  Brain, 
  Play, 
  Loader2, 
  ChevronDown, 
  ChevronRight,
  HelpCircle,
  RotateCcw,
  TrendingDown,
  Lightbulb,
  Code2,
  ArrowRight,
  Sparkles
} from "lucide-react";
import { cn } from "@/lib/utils";
import { trpc } from "@/lib/trpc";

// LoRA 参数元数据
const loraParamsMeta = [
  {
    name: "learning_rate",
    label: "学习率 (Learning Rate)",
    group: "training",
    type: "slider",
    range: [0.00001, 0.001],
    step: 0.00001,
    defaultValue: 0.0001,
    shortDescription: "控制每次参数更新的步长大小，太大会震荡，太小会收敛慢。",
    longExplanation: "学习率是深度学习中最重要的超参数之一。它决定了每次梯度下降时参数更新的幅度。对于 LoRA 微调，通常使用比全量微调更小的学习率（如 1e-4 到 5e-5），因为我们只更新少量参数，需要更精细的调整。",
    examples: [
      { value: 0.00005, description: "保守的学习率，训练稳定但较慢" },
      { value: 0.0001, description: "常用的默认值，平衡速度和稳定性" },
      { value: 0.0003, description: "较激进的学习率，可能更快收敛但有风险" }
    ]
  },
  {
    name: "num_epochs",
    label: "训练轮数 (Epochs)",
    group: "training",
    type: "number",
    range: [1, 20],
    step: 1,
    defaultValue: 3,
    shortDescription: "模型遍历整个训练数据集的次数。",
    longExplanation: "一个 epoch 表示模型看完了所有训练样本一次。对于 LoRA 微调，通常 1-5 个 epoch 就足够了，因为预训练模型已经有很好的基础知识，我们只需要让它适应特定任务。过多的 epoch 可能导致过拟合。",
    examples: [
      { value: 1, description: "快速微调，适合大数据集" },
      { value: 3, description: "常用的默认值" },
      { value: 5, description: "更充分的训练，适合小数据集" }
    ]
  },
  {
    name: "lora_r",
    label: "LoRA 秩 (Rank)",
    group: "lora",
    type: "number",
    range: [4, 128],
    step: 4,
    defaultValue: 8,
    shortDescription: "低秩分解的秩，决定了 LoRA 层的表达能力和参数量。",
    longExplanation: "LoRA 的核心思想是将权重更新分解为两个低秩矩阵的乘积：ΔW = BA，其中 B 是 d×r 矩阵，A 是 r×k 矩阵。秩 r 越大，LoRA 能表达的变化越复杂，但参数量也越多。对于大多数任务，r=8 或 r=16 就足够了。",
    examples: [
      { value: 4, description: "最小秩，参数最少，适合简单任务" },
      { value: 8, description: "常用默认值，平衡效果和效率" },
      { value: 32, description: "较大秩，更强表达能力，适合复杂任务" }
    ]
  },
  {
    name: "lora_alpha",
    label: "LoRA Alpha",
    group: "lora",
    type: "number",
    range: [8, 64],
    step: 8,
    defaultValue: 16,
    shortDescription: "LoRA 的缩放因子，通常设为秩的 2 倍。",
    longExplanation: "Alpha 是一个缩放系数，实际的 LoRA 更新会乘以 alpha/r。这个设计让我们可以在不改变初始化的情况下调整 LoRA 的影响强度。通常 alpha 设为 r 的 1-2 倍。",
    examples: [
      { value: 8, description: "与秩相等，标准缩放" },
      { value: 16, description: "常用默认值" },
      { value: 32, description: "更强的 LoRA 影响" }
    ]
  },
  {
    name: "lora_dropout",
    label: "LoRA Dropout",
    group: "lora",
    type: "slider",
    range: [0, 0.5],
    step: 0.05,
    defaultValue: 0.1,
    shortDescription: "在 LoRA 层应用的 dropout 比例，用于防止过拟合。",
    longExplanation: "Dropout 是一种正则化技术，在训练时随机将一部分神经元的输出置零。这迫使网络学习更鲁棒的特征，减少对特定神经元的依赖。对于 LoRA，适度的 dropout（如 0.05-0.1）可以帮助防止过拟合。",
    examples: [
      { value: 0, description: "不使用 dropout" },
      { value: 0.1, description: "轻微的正则化" },
      { value: 0.2, description: "较强的正则化，适合小数据集" }
    ]
  },
  {
    name: "batch_size",
    label: "批次大小 (Batch Size)",
    group: "training",
    type: "number",
    range: [1, 32],
    step: 1,
    defaultValue: 4,
    shortDescription: "每次参数更新使用的样本数量。",
    longExplanation: "批次大小决定了每次梯度计算使用多少个样本。较大的批次可以更稳定地估计梯度，但需要更多显存；较小的批次训练更快，但梯度噪声更大。对于 LoRA 微调，由于参数量小，通常可以使用较大的批次。",
    examples: [
      { value: 1, description: "随机梯度下降，噪声大但显存占用小" },
      { value: 4, description: "常用的小批次" },
      { value: 16, description: "较大批次，需要更多显存" }
    ]
  },
  {
    name: "warmup_ratio",
    label: "预热比例 (Warmup Ratio)",
    group: "training",
    type: "slider",
    range: [0, 0.2],
    step: 0.01,
    defaultValue: 0.03,
    shortDescription: "训练初期逐渐增加学习率的比例。",
    longExplanation: "Warmup 是一种学习率调度策略，在训练开始时使用较小的学习率，然后逐渐增加到设定值。这可以帮助模型在训练初期更稳定，避免因为初始参数不好而导致的剧烈震荡。",
    examples: [
      { value: 0, description: "不使用预热" },
      { value: 0.03, description: "3% 的步数用于预热" },
      { value: 0.1, description: "10% 的步数用于预热" }
    ]
  },
  {
    name: "weight_decay",
    label: "权重衰减 (Weight Decay)",
    group: "training",
    type: "slider",
    range: [0, 0.1],
    step: 0.01,
    defaultValue: 0.01,
    shortDescription: "L2 正则化系数，防止权重过大。",
    longExplanation: "权重衰减是一种正则化技术，通过在损失函数中添加权重的 L2 范数来惩罚过大的权重。这有助于防止过拟合，使模型更加泛化。对于 LoRA，通常使用较小的权重衰减。",
    examples: [
      { value: 0, description: "不使用权重衰减" },
      { value: 0.01, description: "轻微的正则化" },
      { value: 0.05, description: "较强的正则化" }
    ]
  }
];

interface LoRAParams {
  learning_rate: number;
  num_epochs: number;
  lora_r: number;
  lora_alpha: number;
  lora_dropout: number;
  batch_size: number;
  warmup_ratio: number;
  weight_decay: number;
}

interface TrainingResult {
  trainingCurve: Array<{
    epoch: number;
    step: number;
    loss: number;
    val_loss: number;
    learning_rate: number;
  }>;
  metrics: {
    finalLoss: number;
    finalValLoss: number;
    bestEpoch: number;
    totalTrainingTime: string;
    parameterCount: string;
  };
  beforeAfterExamples: Array<{
    input: string;
    beforeOutput: string;
    afterOutput: string;
    explanation: string;
  }>;
  insights: string[];
  parameterAnalysis: string;
}

export default function LoRALab() {
  const [params, setParams] = useState<LoRAParams>({
    learning_rate: 0.0001,
    num_epochs: 3,
    lora_r: 8,
    lora_alpha: 16,
    lora_dropout: 0.1,
    batch_size: 4,
    warmup_ratio: 0.03,
    weight_decay: 0.01,
  });
  const [selectedParam, setSelectedParam] = useState<typeof loraParamsMeta[0] | null>(null);
  const [taskDescription, setTaskDescription] = useState("情感分析任务：将用户评论分类为正面、负面或中性");
  const [trainDataSummary, setTrainDataSummary] = useState("1000 条电商评论数据，正面 400 条，负面 350 条，中性 250 条");
  const [sampleInputs, setSampleInputs] = useState([
    "这个产品质量很好，值得购买",
    "发货太慢了，等了两周",
    "一般般吧，没什么特别的"
  ]);
  const [result, setResult] = useState<TrainingResult | null>(null);
  const [isSimulating, setIsSimulating] = useState(false);
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({
    training: true,
    lora: true
  });

  const simulateMutation = trpc.lora.simulate.useMutation();

  const handleSimulate = useCallback(async () => {
    setIsSimulating(true);
    try {
      const response = await simulateMutation.mutateAsync({
        params,
        taskDescription,
        trainDataSummary,
        sampleInputs,
      });
      setResult(response);
      toast.success("模拟训练完成！");
    } catch (error) {
      console.error("Simulation error:", error);
      toast.error("模拟失败，请稍后重试");
    } finally {
      setIsSimulating(false);
    }
  }, [params, taskDescription, trainDataSummary, sampleInputs, simulateMutation]);

  const resetParams = useCallback(() => {
    setParams({
      learning_rate: 0.0001,
      num_epochs: 3,
      lora_r: 8,
      lora_alpha: 16,
      lora_dropout: 0.1,
      batch_size: 4,
      warmup_ratio: 0.03,
      weight_decay: 0.01,
    });
  }, []);

  const trainingParams = loraParamsMeta.filter(p => p.group === "training");
  const loraSpecificParams = loraParamsMeta.filter(p => p.group === "lora");

  const renderParam = (param: typeof loraParamsMeta[0]) => {
    const value = params[param.name as keyof LoRAParams];
    const isSelected = selectedParam?.name === param.name;

    return (
      <div
        key={param.name}
        className={cn(
          "p-3 rounded-lg border transition-all cursor-pointer",
          isSelected ? "border-primary bg-primary/5 shadow-sm" : "border-transparent hover:border-border hover:bg-muted/50"
        )}
        onClick={() => setSelectedParam(param)}
      >
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <Label className="font-medium text-sm">{param.label}</Label>
            <Tooltip>
              <TooltipTrigger asChild>
                <HelpCircle className="h-3.5 w-3.5 text-muted-foreground" />
              </TooltipTrigger>
              <TooltipContent side="right" className="max-w-xs">
                <p className="text-sm">{param.shortDescription}</p>
              </TooltipContent>
            </Tooltip>
          </div>
          <span className="text-sm font-mono text-muted-foreground">
            {param.name === "learning_rate" ? value.toExponential(1) : value}
          </span>
        </div>

        {param.type === "slider" && param.range && (
          <div className="flex items-center gap-3">
            <span className="text-xs text-muted-foreground w-12">
              {param.name === "learning_rate" ? param.range[0].toExponential(0) : param.range[0]}
            </span>
            <Slider
              value={[value]}
              min={param.range[0]}
              max={param.range[1]}
              step={param.step || 0.01}
              onValueChange={([v]) => setParams(prev => ({ ...prev, [param.name]: v }))}
              className="flex-1"
              onClick={(e) => e.stopPropagation()}
            />
            <span className="text-xs text-muted-foreground w-12 text-right">
              {param.name === "learning_rate" ? param.range[1].toExponential(0) : param.range[1]}
            </span>
          </div>
        )}

        {param.type === "number" && (
          <Input
            type="number"
            value={value}
            onChange={(e) => setParams(prev => ({ ...prev, [param.name]: Number(e.target.value) }))}
            min={param.range?.[0]}
            max={param.range?.[1]}
            step={param.step || 1}
            className="h-8"
            onClick={(e) => e.stopPropagation()}
          />
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <p className="rounded-lg border p-3 text-sm">教学模拟 · 不执行训练。曲线、耗时与样例仅作示意。已配置模型时，模拟会将任务描述和样例发送至模型服务。</p>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* 左侧：任务配置和参数 */}
        <div className="lg:col-span-4 space-y-4">
          {/* 任务配置 */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Brain className="h-4 w-4" />
                任务配置
              </CardTitle>
              <CardDescription>
                描述你的微调任务和训练数据
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label className="text-sm">任务描述</Label>
                <Textarea
                  value={taskDescription}
                  onChange={(e) => setTaskDescription(e.target.value)}
                  placeholder="描述你想让模型学会什么..."
                  className="mt-1.5 min-h-[80px]"
                />
              </div>
              <div>
                <Label className="text-sm">训练数据摘要</Label>
                <Textarea
                  value={trainDataSummary}
                  onChange={(e) => setTrainDataSummary(e.target.value)}
                  placeholder="描述你的训练数据..."
                  className="mt-1.5 min-h-[60px]"
                />
              </div>
              <div>
                <Label className="text-sm">测试样例（每行一条）</Label>
                <Textarea
                  value={sampleInputs.join("\n")}
                  onChange={(e) => setSampleInputs(e.target.value.split("\n").filter(s => s.trim()))}
                  placeholder="输入测试样例..."
                  className="mt-1.5 min-h-[80px]"
                />
              </div>
            </CardContent>
          </Card>

          {/* 参数控制台 */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Sparkles className="h-4 w-4" />
                    LoRA 参数
                  </CardTitle>
                  <CardDescription className="mt-1">
                    调整参数，观察训练效果
                  </CardDescription>
                </div>
                <Button variant="ghost" size="sm" onClick={resetParams}>
                  <RotateCcw className="h-4 w-4 mr-1" />
                  重置
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* 训练参数 */}
              <Collapsible
                open={expandedGroups.training}
                onOpenChange={(open) => setExpandedGroups(prev => ({ ...prev, training: open }))}
              >
                <CollapsibleTrigger className="flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground w-full">
                  {expandedGroups.training ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                  训练参数
                  <Badge variant="secondary" className="ml-auto">{trainingParams.length}</Badge>
                </CollapsibleTrigger>
                <CollapsibleContent className="mt-2 space-y-1">
                  {trainingParams.map(renderParam)}
                </CollapsibleContent>
              </Collapsible>

              {/* LoRA 特定参数 */}
              <Collapsible
                open={expandedGroups.lora}
                onOpenChange={(open) => setExpandedGroups(prev => ({ ...prev, lora: open }))}
              >
                <CollapsibleTrigger className="flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground w-full">
                  {expandedGroups.lora ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                  LoRA 参数
                  <Badge variant="secondary" className="ml-auto">{loraSpecificParams.length}</Badge>
                </CollapsibleTrigger>
                <CollapsibleContent className="mt-2 space-y-1">
                  {loraSpecificParams.map(renderParam)}
                </CollapsibleContent>
              </Collapsible>

              <Button onClick={handleSimulate} disabled={isSimulating} className="w-full">
                {isSimulating ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                ) : (
                  <Play className="h-4 w-4 mr-2" />
                )}
                开始模拟训练
              </Button>
            </CardContent>
          </Card>
        </div>

        {/* 中间：训练结果 */}
        <div className="lg:col-span-5 space-y-4">
          {/* 训练曲线 */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <TrendingDown className="h-4 w-4" />
                训练曲线
              </CardTitle>
            </CardHeader>
            <CardContent>
              {!result ? (
                <div className="flex flex-col items-center justify-center py-12 text-center">
                  <div className="bg-muted/50 p-4 rounded-full mb-4">
                    <TrendingDown className="h-8 w-8 text-muted-foreground" />
                  </div>
                  <p className="text-muted-foreground">点击"开始模拟训练"</p>
                  <p className="text-xs text-muted-foreground mt-1">查看训练曲线</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* 简单的文本形式展示训练曲线 */}
                  <div className="bg-muted/30 rounded-lg p-4">
                    <div className="grid grid-cols-4 gap-2 text-xs font-medium text-muted-foreground mb-2">
                      <span>Epoch</span>
                      <span>Train Loss</span>
                      <span>Val Loss</span>
                      <span>LR</span>
                    </div>
                    <ScrollArea className="h-[200px]">
                      {result.trainingCurve.map((point, i) => (
                        <div key={i} className="grid grid-cols-4 gap-2 text-sm py-1 border-b border-border/50 last:border-0">
                          <span className="font-mono">{point.epoch}</span>
                          <span className="font-mono text-orange-500">{point.loss.toFixed(4)}</span>
                          <span className="font-mono text-blue-500">{point.val_loss.toFixed(4)}</span>
                          <span className="font-mono text-muted-foreground">{point.learning_rate.toExponential(1)}</span>
                        </div>
                      ))}
                    </ScrollArea>
                  </div>

                  {/* 指标摘要 */}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="p-3 rounded-lg bg-green-500/10 border border-green-500/20">
                      <p className="text-xs text-muted-foreground">最终训练 Loss</p>
                      <p className="text-lg font-bold text-green-600">{result.metrics.finalLoss}</p>
                    </div>
                    <div className="p-3 rounded-lg bg-blue-500/10 border border-blue-500/20">
                      <p className="text-xs text-muted-foreground">最终验证 Loss</p>
                      <p className="text-lg font-bold text-blue-600">{result.metrics.finalValLoss}</p>
                    </div>
                    <div className="p-3 rounded-lg bg-purple-500/10 border border-purple-500/20">
                      <p className="text-xs text-muted-foreground">训练时间</p>
                      <p className="text-lg font-bold text-purple-600">{result.metrics.totalTrainingTime}</p>
                    </div>
                    <div className="p-3 rounded-lg bg-orange-500/10 border border-orange-500/20">
                      <p className="text-xs text-muted-foreground">参数量</p>
                      <p className="text-lg font-bold text-orange-600">{result.metrics.parameterCount}</p>
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* 训练前后对比 */}
          {result && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <ArrowRight className="h-4 w-4" />
                  训练前后对比
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ScrollArea className="h-[250px]">
                  <div className="space-y-4">
                    {result.beforeAfterExamples.map((example, i) => (
                      <div key={i} className="p-3 rounded-lg border">
                        <p className="text-sm font-medium mb-2">输入：{example.input}</p>
                        <div className="grid grid-cols-2 gap-3">
                          <div className="p-2 rounded bg-red-500/10">
                            <p className="text-xs text-red-600 font-medium mb-1">训练前</p>
                            <p className="text-xs text-muted-foreground">{example.beforeOutput}</p>
                          </div>
                          <div className="p-2 rounded bg-green-500/10">
                            <p className="text-xs text-green-600 font-medium mb-1">训练后</p>
                            <p className="text-xs text-muted-foreground">{example.afterOutput}</p>
                          </div>
                        </div>
                        <p className="text-xs text-muted-foreground mt-2 italic">{example.explanation}</p>
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              </CardContent>
            </Card>
          )}

          {/* 训练洞察 */}
          {result && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Lightbulb className="h-4 w-4" />
                  训练洞察
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {result.insights.map((insight, i) => (
                    <div key={i} className="flex items-start gap-2 p-2 rounded bg-muted/50">
                      <Lightbulb className="h-4 w-4 text-yellow-500 mt-0.5 flex-shrink-0" />
                      <p className="text-sm">{insight}</p>
                    </div>
                  ))}
                </div>
                {result.parameterAnalysis && (
                  <div className="mt-4 p-3 rounded-lg border bg-card">
                    <p className="text-sm font-medium mb-1">参数分析</p>
                    <p className="text-sm text-muted-foreground">{result.parameterAnalysis}</p>
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>

        {/* 右侧：参数详情 */}
        <div className="lg:col-span-3">
          <Card className="sticky top-24">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">参数详解</CardTitle>
            </CardHeader>
            <CardContent>
              {selectedParam ? (
                <div className="space-y-4 fade-in">
                  <div>
                    <h4 className="font-medium">{selectedParam.label}</h4>
                    <p className="text-sm text-muted-foreground mt-1">{selectedParam.shortDescription}</p>
                  </div>
                  <div>
                    <h5 className="text-sm font-medium mb-2">详细解释</h5>
                    <p className="text-sm text-muted-foreground leading-relaxed">{selectedParam.longExplanation}</p>
                  </div>
                  <div>
                    <h5 className="text-sm font-medium mb-2">示例值</h5>
                    <div className="space-y-2">
                      {selectedParam.examples.map((ex, i) => (
                        <div key={i} className="flex items-start gap-2 p-2 rounded bg-muted/50">
                          <Badge variant="outline" className="font-mono">
                            {selectedParam.name === "learning_rate" ? (ex.value as number).toExponential(1) : ex.value}
                          </Badge>
                          <span className="text-xs text-muted-foreground">{ex.description}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-8 text-center">
                  <HelpCircle className="h-8 w-8 text-muted-foreground/30 mb-2" />
                  <p className="text-sm text-muted-foreground">点击左侧任意参数</p>
                  <p className="text-xs text-muted-foreground">查看详细解释</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

