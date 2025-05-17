import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import Home from "@/pages/Home";
import KanbanBoard from "@/pages/KanbanBoard";
import { LeadProvider } from "./contexts/LeadContext";
import { StageProvider } from "./contexts/StageContext";
import { SessionProvider } from "./contexts/SessionContext";
import StagesManager from "@/pages/StagesManager";

function Router() {
  return (
    <Switch>
      <Route path="/" component={Home} />
      {/* Rotas padrão sem sessão */}
      <Route path="/kanban" component={KanbanBoard} />
      <Route path="/stages" component={StagesManager} />
      
      {/* Rotas com ID de sessão para diferentes empresas */}
      <Route path="/session/:sessionId/kanban" component={KanbanBoard} />
      <Route path="/session/:sessionId/stages" component={StagesManager} />
      
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <SessionProvider>
        <StageProvider>
          <LeadProvider>
            <TooltipProvider>
              <Toaster />
              <Router />
            </TooltipProvider>
          </LeadProvider>
        </StageProvider>
      </SessionProvider>
    </QueryClientProvider>
  );
}

export default App;
