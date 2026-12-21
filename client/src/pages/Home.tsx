import { useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { toast } from "sonner";
import { 
  FileText, 
  Brain, 
  GraduationCap, 
  Play, 
  Loader2,
  Sparkles,
  CheckCircle2,
  Plus,
  Trash2,
  RotateCcw,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  BookOpen,
  ArrowRight,
  Code2,
  Target,
  Zap
} from "lucide-react";
import { ParamConsole, ParamDetailPanel, parametersMeta } from "@/components/ParamConsole";
import { CodeClassroom } from "@/components/CodeClassroom";
import { trpc } from "@/lib/trpc";
import type { QwenParams, QwenParamMeta, AnnotationResult, RequestSnapshot } from "@shared/types";
import { cn } from "@/lib/utils";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Link } from "wouter";

// 标注任务类型
const taskTypes = [
  { value: "sentiment", label: "情感分析", description: "分析文本的情感倾向（正面/负面/中性）" },
  { value: "ner", label: "命名实体识别", description: "识别文本中的人名、地名、组织等实体" },
  { value: "classification", label: "文本分类", description: "对文本进行主题或类别分类" },
  { value: "extraction", label: "信息抽取", description: "从文本中抽取关键信息和关系" },
];

// 功能模块卡片数据
const featureModules = [
  {
    id: "text",
    title: "文本标注实验台",
    description: "使用 Qwen API 进行自动文本标注，实时查看代码示例",
    icon: FileText,
    color: "text-blue-500",
    bgColor: "bg-blue-500/10",
    tags: ["情感分析", "实体识别", "信息抽取"],
    href: "/text-lab"
  },
  {
    id: "lora",
    title: "LoRA 微调教学",
    description: "学习 LoRA 微调参数，观察训练过程和效果",
    icon: Brain,
    color: "text-purple-500",
    bgColor: "bg-purple-500/10",
    tags: ["参数高效", "模型适配", "可视化"],
    href: "/lora"
  },
  {
    id: "learn",
    title: "学习中心",
    description: "通过自适应练习巩固 Qwen API 知识",
    icon: GraduationCap,
    color: "text-green-500",
    bgColor: "bg-green-500/10",
    tags: ["自适应学习", "代码练习", "进度追踪"],
    href: "/learn"
  },
];

// 平台特色
const platformFeatures = [
  {
    icon: Code2,
    title: "实时代码生成",
    description: "每次 API 调用都会生成对应的 Python/TypeScript 代码示例"
  },
  {
    icon: BookOpen,
    title: "行级代码讲解",
    description: "点击代码任意一行，查看面向新手的详细解释"
  },
  {
    icon: Target,
    title: "参数可视化",
    description: "通过滑块调整参数，实时观察对输出的影响"
  },
  {
    icon: Zap,
    title: "自适应学习",
    description: "根据学习状态动态生成练习题，巩固薄弱知识点"
  },
];

export default function Home() {
  return (
    <div className="min-h-screen bg-background">
      {/* 顶部导航 */}
      <header className="border-b bg-card/50 backdrop-blur-sm sticky top-0 z-50">
        <div className="container flex flex-col gap-2 py-2 items-center sm:flex-row sm:justify-between sm:h-16">
          <Link href="/" className="flex items-center gap-3 hover:opacity-80 transition-opacity">
            <div className="bg-primary/10 p-2 rounded-lg">
              <Sparkles className="h-6 w-6 text-primary" />
            </div>
            <div>
              <h1 className="font-bold text-lg">Qwen 学习教室</h1>
            </div>
          </Link>
          <nav className="flex items-center justify-center flex-wrap gap-1 [&_svg]:max-sm:hidden [&_button]:max-sm:px-1 [&_button]:max-sm:text-xs">
            <Link href="/text-lab">
              <Button variant="ghost" size="sm" className="gap-2">
                <FileText className="h-4 w-4" />
                文本标注实验台
              </Button>
            </Link>
            <Link href="/lora">
              <Button variant="ghost" size="sm" className="gap-2">
                <Brain className="h-4 w-4" />
                LoRA 微调教学
              </Button>
            </Link>
            <Link href="/learn">
              <Button variant="ghost" size="sm" className="gap-2">
                <GraduationCap className="h-4 w-4" />
                学习中心
              </Button>
            </Link>
          </nav>
        </div>
      </header>

      {/* Hero 区域 */}
      <section className="py-20 bg-gradient-to-b from-primary/5 to-background">
        <div className="container text-center">
          <Badge variant="secondary" className="mb-4">
            <Sparkles className="h-3 w-3 mr-1" />
            基于 Qwen（千问）API
          </Badge>
          <h1 className="text-4xl md:text-5xl font-bold mb-4">
            LLM 自动化标注与
            <br />
            <span className="text-primary">参数 + 代码学习教室</span>
          </h1>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto mb-8">
            无需密钥即可练习、预览代码和模拟训练。在线标注需要配置模型服务。
            实时查看代码示例，深入理解每个参数的作用。
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <a className="font-medium underline underline-offset-4" href="/sampling/index.html">动手试试采样概率 →</a>
            <Link href="/text-lab">
              <Button size="lg" className="gap-2">
                开始实验
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <Link href="/learn">
              <Button size="lg" variant="outline" className="gap-2">
                进入学习中心
                <GraduationCap className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* 功能模块 */}
      <section className="py-16">
        <div className="container">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold mb-4">功能模块</h2>
            <p className="text-muted-foreground">
              三大核心模块，覆盖从基础 API 调用到模型微调的完整学习路径
            </p>
          </div>
          <div className="grid md:grid-cols-3 gap-6">
            {featureModules.map((module) => {
              const Icon = module.icon;
              return (
                <Link key={module.id} href={module.href}>
                  <Card className="h-full hover:shadow-lg transition-all hover:border-primary/50 cursor-pointer group">
                    <CardHeader>
                      <div className={cn("w-12 h-12 rounded-lg flex items-center justify-center mb-4", module.bgColor)}>
                        <Icon className={cn("h-6 w-6", module.color)} />
                      </div>
                      <CardTitle className="flex items-center justify-between">
                        {module.title}
                        <ArrowRight className="h-4 w-4 opacity-0 group-hover:opacity-100 transition-opacity" />
                      </CardTitle>
                      <CardDescription>{module.description}</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="flex flex-wrap gap-2">
                        {module.tags.map((tag) => (
                          <Badge key={tag} variant="secondary" className="text-xs">
                            {tag}
                          </Badge>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* 平台特色 */}
      <section className="py-16 bg-muted/30">
        <div className="container">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold mb-4">平台特色</h2>
            <p className="text-muted-foreground">
              专为 LLM API 学习设计的交互式教学体验
            </p>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            {platformFeatures.map((feature, index) => {
              const Icon = feature.icon;
              return (
                <Card key={index} className="text-center">
                  <CardContent className="pt-6">
                    <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
                      <Icon className="h-6 w-6 text-primary" />
                    </div>
                    <h3 className="font-semibold mb-2">{feature.title}</h3>
                    <p className="text-sm text-muted-foreground">{feature.description}</p>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-16">
        <div className="container text-center">
          <h2 className="text-2xl font-bold mb-4">准备好开始学习了吗？</h2>
          <p className="text-muted-foreground mb-8">
            从文本标注实验台开始，体验交互式的 LLM API 学习之旅
          </p>
          <Link href="/text-lab">
            <Button size="lg" className="gap-2">
              立即开始
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </div>
      </section>

      {/* 页脚 */}
      <footer className="border-t py-8">
        <div className="container flex items-center justify-between text-sm text-muted-foreground">
          <p>Qwen 学习教室 - 交互式 LLM API 学习平台</p>
          <p>基于 Qwen（千问）API 构建</p>
        </div>
      </footer>
    </div>
  );
}

