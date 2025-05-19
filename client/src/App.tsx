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
import StagesManager from "@/pages/StagesManager";

function Router() {
  return (
    <Switch>
      <Route path="/" component={Home} />
      <Route path="/:accountId/kanban" component={KanbanBoard} />
      <Route path="/:accountId/stages" component={StagesManager} />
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
