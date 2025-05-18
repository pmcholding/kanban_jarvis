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
import ViewCompanies from "@/pages/ViewCompanies";
import AddCompany from "@/pages/AddCompany";

import ProtectedRoute from "./components/ProtectedRoute";

function Router() {
  return (
    <Switch>
      <Route path="/login" component={Login} />
      
      <Route path="/">
        {() => (
          <ProtectedRoute>
            <Home />
          </ProtectedRoute>
        )}
      </Route>
      
      <Route path="/kanban">
        {() => (
          <ProtectedRoute>
            <KanbanBoard />
          </ProtectedRoute>
        )}
      </Route>
      
      <Route path="/stages">
        {() => (
          <ProtectedRoute>
            <StagesManager />
          </ProtectedRoute>
        )}
      </Route>
      
      <Route path="/companies/view">
        {() => (
          <ProtectedRoute>
            <ViewCompanies />
          </ProtectedRoute>
        )}
      </Route>
      
      <Route path="/companies/add">
        {() => (
          <ProtectedRoute>
            <AddCompany />
          </ProtectedRoute>
        )}
      </Route>
      
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <StageProvider>
          <LeadProvider>
            <TooltipProvider>
              <Toaster />
              <Router />
            </TooltipProvider>
          </LeadProvider>
        </StageProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
