import type { Express, Request, Response } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { 
  insertLeadSchema, 
  updateLeadSchema, 
  insertStageSchema,
  updateStageSchema,
  chatwootWebhookSchema, 
  LeadStatus 
} from "@shared/schema";
import { ZodError } from "zod";

export async function registerRoutes(app: Express): Promise<Server> {
  // Get all leads
  app.get("/api/leads", async (req: Request, res: Response) => {
    try {
      const leads = await storage.getAllLeads();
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
      const leads = await storage.searchLeads(term);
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
  app.post("/api/webhook/chatwoot", async (req: Request, res: Response) => {
    try {
      console.log("\n=== WEBHOOK CHATWOOT RECEBIDO ===");
      console.log("Headers:", JSON.stringify(req.headers, null, 2));
      console.log("Body:", JSON.stringify(req.body, null, 2));
      console.log("=================================\n");
      
      // Parse and validate the webhook data
      const webhookData = chatwootWebhookSchema.parse(req.body);
      
      // Extrair evento principal e payload
      const event = webhookData.event || webhookData.payload?.event;
      const { payload } = webhookData;
      
      console.log(`Evento Chatwoot: ${event}`);
      console.log("Dados do webhook validados:", JSON.stringify(payload, null, 2));
      
      // Definir um nome padrão se o contato não tiver nome
      const contactName = payload.contact.name || "Cliente sem nome";
      
      // Extract lead information from the webhook payload
      const leadData = {
        nome: contactName,
        email: payload.contact.email || "",
        phone: payload.contact.phone_number || "",
        status: LeadStatus.NEW,
        notes: "",
        chat_url: `https://app.chatwoot.com/app/accounts/${payload.account?.id || "1"}/conversations/${payload.conversation.id}`,
        position: 0 // Será ajustado automaticamente pelo storage
      };

      // Criar novo lead para qualquer evento de conversa nova
      // Como o Chatwoot pode enviar diferentes tipos de eventos, vamos ser mais flexíveis
      const isNewConversation = event === "conversation_created" || 
                               event === "conversation.created" ||
                               event === "first_reply_created" ||
                               !event; // Se não houver evento, criamos o lead mesmo assim
      
      if (isNewConversation) {
        console.log("Criando novo lead a partir do webhook...");
        const newLead = await storage.createLead(leadData);
        console.log("✅ Novo lead criado via Chatwoot:", newLead);
        return res.status(201).json(newLead);
      }

      // Se não for um evento de nova conversa, apenas confirmamos o recebimento
      console.log("Evento Chatwoot ignorado (não é uma nova conversa)");
      return res.status(200).json({ 
        message: "Webhook recebido com sucesso, mas não gerou um novo lead",
        event: event || "unknown"
      });
    } catch (error) {
      console.error("❌ Erro ao processar webhook do Chatwoot:", error);
      
      if (error instanceof ZodError) {
        console.error("Erro de validação Zod:", error.format());
        
        // Mesmo com erro de validação, tentamos criar um lead com o máximo de informações possíveis
        try {
          const body = req.body;
          const payload = body.payload || body;
          const contact = payload?.contact || {};
          
          // Tentar extrair dados mesmo com formato inválido
          const fallbackLeadData = {
            nome: contact.name || "Cliente (webhook)",
            email: contact.email || "",
            phone: contact.phone_number || "",
            status: LeadStatus.NEW,
            notes: "Lead criado a partir de webhook com formato não reconhecido",
            position: 0
          };
          
          const newLead = await storage.createLead(fallbackLeadData);
          console.log("✅ Novo lead criado apesar do erro de validação:", newLead);
          return res.status(201).json(newLead);
        } catch (secondError) {
          console.error("Tentativa de criar lead com dados parciais falhou:", secondError);
        }
        
        return res.status(400).json({ message: "Formato de webhook não reconhecido" });
      }
      
      return res.status(500).json({ message: "Erro ao processar webhook do Chatwoot" });
    }
  });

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
