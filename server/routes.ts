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
import { chatwootWebhookHandler } from "./chatwootWebhook";

export async function registerRoutes(app: Express): Promise<Server> {
  // Get all leads
  app.get("/api/leads", async (req: Request, res: Response) => {
    try {
      // Usar o account_id extraído pelo middleware
      const accountId = req.accountId || "1";
      
      const leads = await storage.getAllLeads(accountId);
      return res.json(leads);
    } catch (error) {
      console.error("Error fetching leads:", error);
      return res.status(500).json({ message: "Failed to fetch leads" });
    }
  });
  
  // Search for leads - This route must come BEFORE the :id route to avoid conflicts
  app.get("/api/leads/search/:term", async (req: Request, res: Response) => {
    try {
      const { term } = req.params;
      // Usar o account_id extraído pelo middleware
      const accountId = req.accountId || "1";
      
      // Buscar leads com o termo e filtrar pelo account_id
      const leads = await storage.searchLeads(term);
      const filteredLeads = leads.filter(lead => lead.account_id === accountId);
      
      return res.json(filteredLeads);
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
      
      // Usar o account_id extraído pelo middleware
      const accountId = req.accountId || "1";

      const lead = await storage.getLead(id);
      if (!lead) {
        return res.status(404).json({ message: "Lead not found" });
      }
      
      // Verificar se o lead pertence à conta atual
      if (lead.account_id !== accountId) {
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
      // Usar o account_id extraído pelo middleware
      const accountId = req.accountId || "1";
      
      // Adicionar o account_id aos dados do lead
      const leadData = insertLeadSchema.parse({
        ...req.body,
        account_id: accountId
      });
      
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
      
      // Usar o account_id extraído pelo middleware
      const accountId = req.accountId || "1";
      
      // Verificar se o lead existe e pertence à conta atual
      const existingLead = await storage.getLead(id);
      if (!existingLead) {
        return res.status(404).json({ message: "Lead not found" });
      }
      
      // Verificar se o lead pertence à conta atual
      if (existingLead.account_id !== accountId) {
        return res.status(404).json({ message: "Lead not found" });
      }

      const leadData = updateLeadSchema.parse(req.body);
      
      console.log(`Updating lead ${id} with data:`, leadData);
      
      // Special case for repositioning
      if (leadData.stage_id !== undefined && leadData.position !== undefined) {
        // This is a drag operation that updates both stage and position
        console.log(`Drag operation: Moving lead ${id} to stage ${leadData.stage_id} at position ${leadData.position}`);
      } else if (leadData.status && leadData.position !== undefined) {
        // Compatibilidade com o método antigo que usa status
        console.log(`Drag operation (status): Moving lead ${id} to status ${leadData.status} at position ${leadData.position}`);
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
      
      // Usar o account_id extraído pelo middleware
      const accountId = req.accountId || "1";
      
      // Verificar se o lead existe e pertence à conta atual
      const existingLead = await storage.getLead(id);
      if (!existingLead) {
        return res.status(404).json({ message: "Lead not found" });
      }
      
      // Verificar se o lead pertence à conta atual
      if (existingLead.account_id !== accountId) {
        return res.status(404).json({ message: "Lead not found" });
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
      // Usar o account_id extraído pelo middleware
      const accountId = req.accountId || "1";
      
      const stages = await storage.getAllStages(accountId);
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
      
      // Usar o account_id extraído pelo middleware
      const accountId = req.accountId || "1";

      const stage = await storage.getStage(id);
      if (!stage) {
        return res.status(404).json({ message: "Stage not found" });
      }
      
      // Verificar se o estágio pertence à conta atual
      if (stage.account_id !== accountId) {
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
      // Usar o account_id extraído pelo middleware
      const accountId = req.accountId || "1";
      
      // Adicionar o account_id aos dados do estágio
      const stageData = insertStageSchema.parse({
        ...req.body,
        account_id: accountId
      });
      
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
      
      // Usar o account_id extraído pelo middleware
      const accountId = req.accountId || "1";
      
      // Verificar se o estágio existe e pertence à conta atual
      const existingStage = await storage.getStage(id);
      if (!existingStage) {
        return res.status(404).json({ message: "Stage not found" });
      }
      
      // Verificar se o estágio pertence à conta atual
      if (existingStage.account_id !== accountId) {
        return res.status(404).json({ message: "Stage not found" });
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
      
      // Usar o account_id extraído pelo middleware
      const accountId = req.accountId || "1";
      
      // Verificar se o estágio existe e pertence à conta atual
      const existingStage = await storage.getStage(id);
      if (!existingStage) {
        return res.status(404).json({ message: "Stage not found" });
      }
      
      // Verificar se o estágio pertence à conta atual
      if (existingStage.account_id !== accountId) {
        return res.status(404).json({ message: "Stage not found" });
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
      
      // Usar o account_id extraído pelo middleware
      const accountId = req.accountId || "1";
      
      // Verificar se todos os estágios pertencem à conta atual
      const stages = await Promise.all(stageIds.map(id => storage.getStage(id)));
      const invalidStages = stages.filter(stage => !stage || stage.account_id !== accountId);
      
      if (invalidStages.length > 0) {
        return res.status(400).json({ 
          message: "Cannot reorder stages: some stage IDs are invalid or do not belong to your account" 
        });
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
