import { Switch, Route, Redirect } from "wouter";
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
import SimpleAdminLogin from "@/pages/SimpleAdminLogin";
import AdminDashboard from "@/pages/AdminDashboard";

function Router() {
  return (
    <Switch>
      {/* Redireciona a raiz para a página de login de administrador */}
      <Route path="/">
        <Redirect to="/admin/login" />
      </Route>
      
      {/* Rotas de administração */}
      <Route path="/admin/login" component={SimpleAdminLogin} />
      <Route path="/admin/dashboard" component={AdminDashboard} />
      
      {/* Rota da home anterior */}
      <Route path="/home" component={Home} />
      
      {/* Rotas padrão sem sessão */}
      <Route path="/kanban" component={KanbanBoard} />
      <Route path="/stages" component={StagesManager} />
      
      {/* Rotas com ID de empresa direto na URL raiz */}
      <Route path="/:accountId" component={KanbanBoard} />
      <Route path="/:accountId/stages" component={StagesManager} />
      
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
