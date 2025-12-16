import { useState, useCallback } from "react";
import { Slider } from "@/components/ui/slider";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Button } from "@/components/ui/button";
import { ChevronDown, ChevronRight, HelpCircle, RotateCcw, Info } from "lucide-react";
import { cn } from "@/lib/utils";
import type { QwenParams, QwenParamMeta } from "@shared/types";

// 参数元数据（从知识库加载）
const parametersMeta: QwenParamMeta[] = [
  {
    name: "temperature",
    label: "温度 (Temperature)",
    group: "common",
    type: "slider",
    range: [0, 2],
    step: 0.1,
    defaultValue: 0.7,
    shortDescription: "控制输出的随机性，就像调节创意开关——值越低越保守，值越高越天马行空。",
    longExplanation: "Temperature 是大语言模型中最重要的参数之一，它控制着模型生成文本时的随机程度。当 temperature 接近 0 时，模型会几乎总是选择概率最高的下一个词，输出非常确定和可预测；当 temperature 较高时，模型会给低概率的词更多机会被选中，从而产生更多样化、更有创意的输出。",
    examples: [
      { value: 0.1, description: "输出高度确定，适合分类、抽取等任务" },
      { value: 0.7, description: "平衡创意与连贯性的默认值" },
      { value: 1.2, description: "输出更加多样，适合创意写作" }
    ]
  },
  {
    name: "top_p",
    label: "核采样 (Top-P)",
    group: "common",
    type: "slider",
    range: [0, 1],
    step: 0.05,
    defaultValue: 0.8,
    shortDescription: "只从概率累计达到 P 的候选词中采样，像是给模型设置一个词汇范围。",
    longExplanation: "Top-P（核采样）将所有可能的下一个词按概率从高到低排序，然后只保留累计概率达到 P 值的那些词作为候选。这种方法能自适应地调整候选词数量。",
    examples: [
      { value: 0.1, description: "只考虑最高概率的少数词" },
      { value: 0.8, description: "保留大部分合理的候选词" },
      { value: 0.95, description: "几乎所有词都有机会被选中" }
    ]
  },
  {
    name: "max_tokens",
    label: "最大生成长度",
    group: "common",
    type: "number",
    range: [1, 8192],
    step: 1,
    defaultValue: 1024,
    shortDescription: "限制模型最多生成多少个 token（大约等于 0.7 个汉字或 0.75 个英文单词）。",
    longExplanation: "Max Tokens 设置了模型单次生成的最大长度上限。对于中文，一个汉字通常是 1-2 个 token；对于英文，一个单词通常是 1-3 个 token。",
    examples: [
      { value: 50, description: "适合简短回答" },
      { value: 512, description: "适合中等长度的回答" },
      { value: 2048, description: "适合较长的内容生成" }
    ]
  },
  {
    name: "repetition_penalty",
    label: "重复惩罚",
    group: "advanced",
    type: "slider",
    range: [1, 2],
    step: 0.05,
    defaultValue: 1.1,
    shortDescription: "降低已出现词汇再次出现的概率，防止模型复读机式地重复自己。",
    longExplanation: "Repetition Penalty 用于解决语言模型常见的重复问题。值越大，惩罚越强，模型越不倾向于重复。",
    examples: [
      { value: 1.0, description: "不施加重复惩罚" },
      { value: 1.1, description: "轻微惩罚，减少明显的重复" },
      { value: 1.5, description: "较强惩罚，强制使用更多样的表达" }
    ]
  },
  {
    name: "seed",
    label: "随机种子",
    group: "advanced",
    type: "number",
    range: [0, 999999999],
    step: 1,
    defaultValue: null,
    shortDescription: "固定随机数生成器的起点，让相同输入产生相同输出，便于复现结果。",
    longExplanation: "Seed 是控制随机数生成器初始状态的参数。设置相同的 seed 可以确保随机操作产生相同的结果，对于调试和结果复现非常重要。",
    examples: [
      { value: null, description: "不设置种子，每次结果可能不同" },
      { value: 42, description: "经典的测试种子值" },
      { value: 12345, description: "任意固定值，用于复现" }
    ]
  }
];

interface ParamConsoleProps {
  params: QwenParams;
  onChange: (params: QwenParams) => void;
  onParamSelect?: (param: QwenParamMeta | null) => void;
  className?: string;
}

export function ParamConsole({ params, onChange, onParamSelect, className }: ParamConsoleProps) {
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({
    common: true,
    advanced: false
  });
  const [selectedParam, setSelectedParam] = useState<string | null>(null);

  const handleParamChange = useCallback((name: string, value: number | string | null) => {
    onChange({ ...params, [name]: value });
  }, [params, onChange]);

  const handleParamClick = useCallback((param: QwenParamMeta) => {
    setSelectedParam(param.name);
    onParamSelect?.(param);
  }, [onParamSelect]);

  const resetToDefaults = useCallback(() => {
    const defaults: QwenParams = {};
    parametersMeta.forEach(p => {
      if (p.defaultValue !== null) {
        (defaults as Record<string, unknown>)[p.name] = p.defaultValue;
      }
    });
    onChange(defaults);
  }, [onChange]);

  const commonParams = parametersMeta.filter(p => p.group === "common");
  const advancedParams = parametersMeta.filter(p => p.group === "advanced");

  const renderParam = (param: QwenParamMeta) => {
    const value = (params as Record<string, unknown>)[param.name];
    const isSelected = selectedParam === param.name;

    return (
      <div
        key={param.name}
        className={cn(
          "p-3 rounded-lg border transition-all cursor-pointer",
          isSelected ? "border-primary bg-primary/5 shadow-sm" : "border-transparent hover:border-border hover:bg-muted/50"
        )}
        onClick={() => handleParamClick(param)}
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
            {value === null || value === undefined ? "未设置" : String(value)}
          </span>
        </div>

        {param.type === "slider" && param.range && (
          <div className="flex items-center gap-3">
            <span className="text-xs text-muted-foreground w-8">{param.range[0]}</span>
            <Slider
              value={[typeof value === "number" ? value : (param.defaultValue as number) || 0]}
              min={param.range[0]}
              max={param.range[1]}
              step={param.step || 0.1}
              onValueChange={([v]) => handleParamChange(param.name, v)}
              className="flex-1"
              onClick={(e) => e.stopPropagation()}
            />
            <span className="text-xs text-muted-foreground w-8 text-right">{param.range[1]}</span>
          </div>
        )}

        {param.type === "number" && (
          <Input
            type="number"
            value={value === null || value === undefined ? "" : String(value)}
            onChange={(e) => {
              const v = e.target.value === "" ? null : Number(e.target.value);
              handleParamChange(param.name, v);
            }}
            min={param.range?.[0]}
            max={param.range?.[1]}
            step={param.step || 1}
            placeholder={param.defaultValue === null ? "可选" : String(param.defaultValue)}
            className="h-8"
            onClick={(e) => e.stopPropagation()}
          />
        )}
      </div>
    );
  };

  return (
    <Card className={cn("", className)}>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-lg flex items-center gap-2">
              <span className="bg-primary/10 p-1.5 rounded">
                <svg className="h-4 w-4 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" />
                </svg>
              </span>
              参数控制台
            </CardTitle>
            <CardDescription className="mt-1">
              调整参数，观察对输出的影响
            </CardDescription>
          </div>
          <Button variant="ghost" size="sm" onClick={resetToDefaults}>
            <RotateCcw className="h-4 w-4 mr-1" />
            重置
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* 常用参数 */}
        <Collapsible
          open={expandedGroups.common}
          onOpenChange={(open) => setExpandedGroups(prev => ({ ...prev, common: open }))}
        >
          <CollapsibleTrigger className="flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground w-full">
            {expandedGroups.common ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
            常用参数
            <span className="text-xs bg-muted px-1.5 py-0.5 rounded">{commonParams.length}</span>
          </CollapsibleTrigger>
          <CollapsibleContent className="mt-2 space-y-1">
            {commonParams.map(renderParam)}
          </CollapsibleContent>
        </Collapsible>

        {/* 高级参数 */}
        <Collapsible
          open={expandedGroups.advanced}
          onOpenChange={(open) => setExpandedGroups(prev => ({ ...prev, advanced: open }))}
        >
          <CollapsibleTrigger className="flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground w-full">
            {expandedGroups.advanced ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
            高级参数
            <span className="text-xs bg-muted px-1.5 py-0.5 rounded">{advancedParams.length}</span>
          </CollapsibleTrigger>
          <CollapsibleContent className="mt-2 space-y-1">
            {advancedParams.map(renderParam)}
          </CollapsibleContent>
        </Collapsible>
      </CardContent>
    </Card>
  );
}

// 参数详情面板组件
interface ParamDetailPanelProps {
  param: QwenParamMeta | null;
  className?: string;
}

export function ParamDetailPanel({ param, className }: ParamDetailPanelProps) {
  if (!param) {
    return (
      <Card className={cn("", className)}>
        <CardContent className="flex flex-col items-center justify-center h-full py-12 text-center">
          <Info className="h-12 w-12 text-muted-foreground/30 mb-4" />
          <p className="text-muted-foreground">点击左侧任意参数</p>
          <p className="text-muted-foreground text-sm">查看详细解释和示例</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={cn("", className)}>
      <CardHeader>
        <CardTitle className="text-lg">{param.label}</CardTitle>
        <CardDescription>{param.shortDescription}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <h4 className="font-medium text-sm mb-2 text-foreground">详细解释</h4>
          <p className="text-sm text-muted-foreground leading-relaxed">
            {param.longExplanation}
          </p>
        </div>

        <div>
          <h4 className="font-medium text-sm mb-2 text-foreground">示例值</h4>
          <div className="space-y-2">
            {param.examples.map((example, i) => (
              <div key={i} className="flex items-start gap-3 p-2 rounded bg-muted/50">
                <span className="font-mono text-sm bg-background px-2 py-0.5 rounded border min-w-[60px] text-center">
                  {example.value === null ? "null" : String(example.value)}
                </span>
                <span className="text-sm text-muted-foreground">{example.description}</span>
              </div>
            ))}
          </div>
        </div>

        {param.range && (
          <div className="flex items-center gap-4 text-sm">
            <span className="text-muted-foreground">取值范围：</span>
            <span className="font-mono">{param.range[0]} ~ {param.range[1]}</span>
            {param.step && (
              <>
                <span className="text-muted-foreground">步长：</span>
                <span className="font-mono">{param.step}</span>
              </>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export { parametersMeta };
