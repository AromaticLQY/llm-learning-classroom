import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import Home from "./pages/Home";
import LoRALab from "./pages/LoRALab";
import LearningCenter from "./pages/LearningCenter";

function Router() {
  return (
    <Switch>
      <Route path={"/"} component={Home} />
      <Route path={"/lora"} component={LoRALabPage} />
      <Route path={"/learn"} component={LearningCenterPage} />
      <Route path={"/404"} component={NotFound} />
      {/* Final fallback route */}
      <Route component={NotFound} />
    </Switch>
  );
}

// 包装页面组件以添加通用布局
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

// 通用头部组件
function Header() {
  return (
    <header className="border-b bg-card/50 backdrop-blur-sm sticky top-0 z-50">
      <div className="container flex items-center justify-between h-16">
        <a href="/" className="flex items-center gap-3 hover:opacity-80 transition-opacity">
          <div className="bg-primary/10 p-2 rounded-lg">
            <svg className="h-6 w-6 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" />
            </svg>
          </div>
          <div>
            <h1 className="font-bold text-lg">LLM 学习教室</h1>
            <p className="text-xs text-muted-foreground">自动化标注 · 参数学习 · 代码实践</p>
          </div>
        </a>
        <nav className="flex items-center gap-1">
          <a href="/" className="px-3 py-2 text-sm rounded-md hover:bg-muted transition-colors">
            文本标注
          </a>
          <a href="/lora" className="px-3 py-2 text-sm rounded-md hover:bg-muted transition-colors">
            LoRA 微调
          </a>
          <a href="/learn" className="px-3 py-2 text-sm rounded-md hover:bg-muted transition-colors">
            学习中心
          </a>
        </nav>
      </div>
    </header>
  );
}

// 通用页脚组件
function Footer() {
  return (
    <footer className="border-t py-6 mt-12">
      <div className="container text-center text-sm text-muted-foreground">
        <p>LLM 学习教室 - 让每个人都能掌握大语言模型开发</p>
      </div>
    </footer>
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
