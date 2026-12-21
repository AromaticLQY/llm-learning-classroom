import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import { Route, Switch, Link, useLocation } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import Home from "./pages/Home";
import TextLab from "./pages/TextLab";
import LoRALab from "./pages/LoRALab";
import LearningCenter from "./pages/LearningCenter";
import { FileText, Brain, GraduationCap, Sparkles } from "lucide-react";
import { cn } from "./lib/utils";
import { Button } from "./components/ui/button";

function Router() {
  return (
    <Switch>
      <Route path={"/"} component={Home} />
      <Route path={"/text-lab"} component={TextLabPage} />
      <Route path={"/lora"} component={LoRALabPage} />
      <Route path={"/learn"} component={LearningCenterPage} />
      <Route path={"/404"} component={NotFound} />
      {/* Final fallback route */}
      <Route component={NotFound} />
    </Switch>
  );
}

// 通用头部组件
function Header() {
  const [location] = useLocation();
  
  const navItems = [
    { href: "/text-lab", label: "文本标注实验台", icon: FileText },
    { href: "/lora", label: "LoRA 微调教学", icon: Brain },
    { href: "/learn", label: "学习中心", icon: GraduationCap },
  ];

  return (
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
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = location === item.href;
            return (
              <Link key={item.href} href={item.href}>
                <Button 
                  variant={isActive ? "secondary" : "ghost"} 
                  size="sm" 
                  className={cn("gap-2", isActive && "bg-primary/10")}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </Button>
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}

// 通用页脚组件
function Footer() {
  return (
    <footer className="border-t py-8">
      <div className="container flex items-center justify-between text-sm text-muted-foreground">
        <p>Qwen 学习教室 - 交互式 LLM API 学习平台</p>
        <p>基于 Qwen（千问）API 构建</p>
      </div>
    </footer>
  );
}

// 包装页面组件以添加通用布局
function TextLabPage() {
  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="container py-6">
        <TextLab />
      </main>
      <Footer />
    </div>
  );
}

function LoRALabPage() {
  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="container py-6">
        <LoRALab />
      </main>
      <Footer />
    </div>
  );
}

function LearningCenterPage() {
  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="container py-6">
        <LearningCenter />
      </main>
      <Footer />
    </div>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="light">
        <TooltipProvider>
          <Toaster />
          <Router />
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;

