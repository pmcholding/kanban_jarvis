import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import Home from "@/pages/Home";
import KanbanBoard from "@/pages/KanbanBoard";
import Login from "@/pages/Login";
import { LeadProvider } from "./contexts/LeadContext";
import { StageProvider } from "./contexts/StageContext";
import { AuthProvider } from "./contexts/AuthContext";
import StagesManager from "@/pages/StagesManager";

function Router() {
  return (
    <Switch>
      <Route path="/login" component={Login} />
      <Route path="/" component={Home} />
      <Route path="/kanban" component={KanbanBoard} />
      <Route path="/stages" component={StagesManager} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <StageProvider>
        <LeadProvider>
          <TooltipProvider>
            <Toaster />
            <Router />
          </TooltipProvider>
        </LeadProvider>
      </StageProvider>
    </QueryClientProvider>
  );
}

export default App;
