import type { Express, Request, Response, NextFunction } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { 
  insertLeadSchema, 
  updateLeadSchema, 
  insertStageSchema,
  updateStageSchema,
  chatwootWebhookSchema,
  LeadStatus,
  InsertLead,
  Lead
} from "@shared/schema";
import { ZodError } from "zod";
import { chatwootWebhookHandler } from "./chatwootHandler";

// Importações para o sistema de autenticação e gerenciamento de empresas
import authRouter from "./auth/routes";
import companyRouter from "./controllers/companyRoutes";

export async function registerRoutes(app: Express): Promise<Server> {
  // Registrar rotas de autenticação e gerenciamento de empresas
  app.use('/api/auth', authRouter);
  app.use('/api/companies', companyRouter);
  // Get all leads
  app.get("/api/leads", async (req: Request, res: Response) => {
    try {
      // Verificar se existe companyId na consulta (para filtrar por empresa)
      const companyId = req.query.companyId ? parseInt(req.query.companyId as string) : undefined;
      
      if (companyId) {
        console.log(`Fetching leads for company ID: ${companyId}`);
        // Buscar leads associados a esta empresa
        const leads = await storage.getAllLeads(companyId);
        return res.json(leads);
      } else {
        // Caso não tenha companyId, buscar todos os leads (comportamento padrão)
        const leads = await storage.getAllLeads();
        return res.json(leads);
      }
    } catch (error) {
      console.error("Error fetching leads:", error);
      return res.status(500).json({ message: "Failed to fetch leads" });
    }
  });
  
  // Search for leads - This route must come BEFORE the :id route to avoid conflicts
  app.get("/api/leads/search/:term", async (req: Request, res: Response) => {
    try {
      const { term } = req.params;
      // Verificar se existe companyId na consulta (para filtrar por empresa)
      const companyId = req.query.companyId ? parseInt(req.query.companyId as string) : undefined;
      
      const leads = await storage.searchLeads(term, companyId);
      return res.json(leads);
    } catch (error) {
      console.error("Error searching leads:", error);
      return res.status(500).json({ message: "Failed to search leads" });
    }
  });

  // Get a single lead by ID
  app.get("/api/leads/:id", async (req: Request, res: Response) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ message: "Invalid lead ID" });
      }

      const lead = await storage.getLead(id);
      if (!lead) {
        return res.status(404).json({ message: "Lead not found" });
      }

      return res.json(lead);
    } catch (error) {
      console.error("Error fetching lead:", error);
      return res.status(500).json({ message: "Failed to fetch lead" });
    }
  });

  // Create a new lead
  app.post("/api/leads", async (req: Request, res: Response) => {
    try {
      const leadData = insertLeadSchema.parse(req.body);
      
      // Verificar se existe accountId na consulta
      const accountId = req.query.accountId as string | undefined;
      
      // Se tiver accountId, adicionar às notas do lead para identificar a qual conta pertence
      if (accountId) {
        console.log(`Creating lead for account ID: ${accountId}`);
        // Adicionar identificador de conta às notas
        const accountNote = `[Account: ${accountId}]`;
        leadData.notes = leadData.notes 
          ? `${leadData.notes}\n${accountNote}`
          : accountNote;
      }
      
      const newLead = await storage.createLead(leadData);
      return res.status(201).json(newLead);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({ message: "Invalid lead data", errors: error.format() });
      }
      console.error("Error creating lead:", error);
      return res.status(500).json({ message: "Failed to create lead" });
    }
  });

  // Update a lead
  app.patch("/api/leads/:id", async (req: Request, res: Response) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ message: "Invalid lead ID" });
      }

      const leadData = updateLeadSchema.parse(req.body);
      
      console.log(`Updating lead ${id} with data:`, leadData);
      
      // Special case for repositioning
      if (leadData.status && leadData.position !== undefined) {
        // This is a drag operation that updates both status and position
        console.log(`Drag operation: Moving lead ${id} to status ${leadData.status} at position ${leadData.position}`);
      } else if (leadData.position !== undefined) {
        // This is a reordering within the same column
        console.log(`Reordering: Moving lead ${id} to position ${leadData.position}`);
      }
      
      const updatedLead = await storage.updateLead(id, leadData);
      
      if (!updatedLead) {
        return res.status(404).json({ message: "Lead not found" });
      }

      return res.json(updatedLead);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({ message: "Invalid lead data", errors: error.format() });
      }
      console.error("Error updating lead:", error);
      return res.status(500).json({ message: "Failed to update lead" });
    }
  });

  // Delete a lead
  app.delete("/api/leads/:id", async (req: Request, res: Response) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ message: "Invalid lead ID" });
      }

      const success = await storage.deleteLead(id);
      if (!success) {
        return res.status(404).json({ message: "Lead not found" });
      }

      return res.json({ success: true });
    } catch (error) {
      console.error("Error deleting lead:", error);
      return res.status(500).json({ message: "Failed to delete lead" });
    }
  });

  // Search route has been moved above the :id route to avoid conflicts

  // Webhook endpoint for Chatwoot integration
  app.post("/api/webhook/chatwoot", chatwootWebhookHandler);

  // STAGES ENDPOINTS
  
  // Get all stages
  app.get("/api/stages", async (req: Request, res: Response) => {
    try {
      const stages = await storage.getAllStages();
      return res.json(stages);
    } catch (error) {
      console.error("Error fetching stages:", error);
      return res.status(500).json({ message: "Failed to fetch stages" });
    }
  });

  // Get a single stage by ID
  app.get("/api/stages/:id", async (req: Request, res: Response) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ message: "Invalid stage ID" });
      }

      const stage = await storage.getStage(id);
      if (!stage) {
        return res.status(404).json({ message: "Stage not found" });
      }

      return res.json(stage);
    } catch (error) {
      console.error("Error fetching stage:", error);
      return res.status(500).json({ message: "Failed to fetch stage" });
    }
  });

  // Create a new stage
  app.post("/api/stages", async (req: Request, res: Response) => {
    try {
      const stageData = insertStageSchema.parse(req.body);
      const newStage = await storage.createStage(stageData);
      return res.status(201).json(newStage);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({ message: "Invalid stage data", errors: error.format() });
      }
      console.error("Error creating stage:", error);
      return res.status(500).json({ message: "Failed to create stage" });
    }
  });

  // Update a stage
  app.patch("/api/stages/:id", async (req: Request, res: Response) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ message: "Invalid stage ID" });
      }

      const stageData = updateStageSchema.parse(req.body);
      const updatedStage = await storage.updateStage(id, stageData);
      
      if (!updatedStage) {
        return res.status(404).json({ message: "Stage not found" });
      }

      return res.json(updatedStage);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({ message: "Invalid stage data", errors: error.format() });
      }
      console.error("Error updating stage:", error);
      return res.status(500).json({ message: "Failed to update stage" });
    }
  });

  // Delete a stage
  app.delete("/api/stages/:id", async (req: Request, res: Response) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ message: "Invalid stage ID" });
      }

      const success = await storage.deleteStage(id);
      if (!success) {
        return res.status(400).json({ 
          message: "Cannot delete stage with leads. Move leads to another stage first." 
        });
      }

      return res.json({ success: true });
    } catch (error) {
      console.error("Error deleting stage:", error);
      return res.status(500).json({ message: "Failed to delete stage" });
    }
  });

  // Reorder stages
  app.post("/api/stages/reorder", async (req: Request, res: Response) => {
    try {
      const { stageIds } = req.body;
      
      if (!Array.isArray(stageIds)) {
        return res.status(400).json({ message: "stageIds must be an array of stage IDs" });
      }
      
      const reorderedStages = await storage.reorderStages(stageIds);
      return res.json(reorderedStages);
    } catch (error) {
      console.error("Error reordering stages:", error);
      return res.status(500).json({ message: "Failed to reorder stages" });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
