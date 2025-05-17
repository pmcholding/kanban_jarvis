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
import { handleChatwootWebhook } from "./webhook";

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
      
      // Sempre criar um lead com o que recebemos, independentemente do formato
      // Vamos tentar extrair as informações de várias maneiras possíveis

      let leadData: InsertLead = {
        nome: "Cliente do WhatsApp",
        email: "",
        phone: "",
        status: LeadStatus.NEW,
        notes: "Lead criado automaticamente pelo webhook do Chatwoot",
        position: 0
      };
      
      // Tentar extrair dados do payload, independentemente da estrutura
      const body = req.body;
      
      // 1. Extrair dados se tivermos a estrutura payload > contact
      if (body.payload?.contact) {
        const { contact } = body.payload;
        if (contact.name) leadData.nome = contact.name;
        if (contact.email) leadData.email = contact.email;
        if (contact.phone_number) leadData.phone = contact.phone_number;
        
        // Tentar extrair o id da conversa para o link do chat
        if (body.payload.conversation?.id) {
          const accountId = body.payload.account?.id || "1";
          const conversationId = body.payload.conversation.id;
          leadData.chat_url = `https://app.chatwoot.com/app/accounts/${accountId}/conversations/${conversationId}`;
        }
        
        // Extrair notas das mensagens
        if (body.payload.conversation?.messages?.[0]?.content) {
          leadData.notes = body.payload.conversation.messages[0].content;
        }
      } 
      // 2. Extrair dados se tivermos a estrutura contact diretamente
      else if (body.contact) {
        if (body.contact.name) leadData.nome = body.contact.name;
        if (body.contact.email) leadData.email = body.contact.email;
        if (body.contact.phone_number) leadData.phone = body.contact.phone_number;
        
        if (body.conversation?.id) {
          const accountId = body.account?.id || "1";
          const conversationId = body.conversation.id;
          leadData.chat_url = `https://app.chatwoot.com/app/accounts/${accountId}/conversations/${conversationId}`;
        }
      }
      // 3. Tentar extrair dados de outros campos possíveis comuns em webhooks
      else if (body.data) {
        const data = body.data;
        if (data.name || data.customer_name || data.sender_name) {
          leadData.nome = data.name || data.customer_name || data.sender_name;
        }
        if (data.email || data.customer_email || data.sender_email) {
          leadData.email = data.email || data.customer_email || data.sender_email;
        }
        if (data.phone || data.phone_number || data.customer_phone) {
          leadData.phone = data.phone || data.phone_number || data.customer_phone;
        }
        if (data.message || data.text || data.content) {
          leadData.notes = data.message || data.text || data.content;
        }
      }
      // 4. Verificar se há dados no próprio corpo da requisição
      else {
        if (body.name) leadData.nome = body.name;
        if (body.email) leadData.email = body.email;
        if (body.phone || body.phone_number) leadData.phone = body.phone || body.phone_number;
        if (body.message || body.text || body.content) {
          leadData.notes = body.message || body.text || body.content;
        }
      }
      
      // Extrair número de telefone do WhatsApp dos cabeçalhos ou corpo se disponível
      // O WhatsApp geralmente envia o número no formato internacional
      if (req.headers['x-wa-id'] || body.wa_id || body.sender_id || body.from) {
        const waId = req.headers['x-wa-id'] || body.wa_id || body.sender_id || body.from;
        if (waId && typeof waId === 'string' && !leadData.phone) {
          leadData.phone = waId;
        }
      }

      // Verificar se já existe um lead com o mesmo telefone ou email
      let existingLead = null;
      
      // 1. Verificar por telefone primeiro (mais importante para identificar duplicatas)
      if (leadData.phone) {
        console.log(`Buscando lead existente com telefone: ${leadData.phone}`);
        // Usar o método especializado que implementamos para comparar números de telefone
        existingLead = await storage.findLeadByPhone(leadData.phone);
        
        if (existingLead) {
          console.log(`Lead encontrado pelo telefone: ID ${existingLead.id}, telefone ${existingLead.phone}`);
        }
      }
      
      // 2. Se não encontrou por telefone, tenta por email
      if (!existingLead && leadData.email) {
        console.log(`Buscando lead existente com email: ${leadData.email}`);
        const emailLeads = await storage.searchLeads(leadData.email);
        
        if (emailLeads.length > 0) {
          existingLead = emailLeads[0];
          console.log(`Lead encontrado pelo email: ID ${existingLead.id}`);
        }
      }

      if (existingLead) {
        // Atualizar notas do lead existente
        const timestamp = new Date().toLocaleString('pt-BR');
        const updatedNotes = existingLead.notes
          ? `${existingLead.notes}\n\n[${timestamp}] ${leadData.notes}`
          : `[${timestamp}] ${leadData.notes}`;
          
        const updatedLead = await storage.updateLead(existingLead.id, {
          notes: updatedNotes
        });
        
        console.log("✅ Lead existente atualizado via webhook:", updatedLead);
        
        return res.status(200).json({
          success: true,
          message: "Lead atualizado com sucesso",
          lead: updatedLead
        });
      }

      // Se não existir, criar novo lead
      console.log("Tentando criar lead com dados extraídos:", leadData);
      const newLead = await storage.createLead(leadData);
      console.log("✅ Novo lead criado via webhook:", newLead);
      
      return res.status(201).json({
        success: true,
        message: "Lead criado com sucesso a partir do webhook",
        lead: newLead
      });
      
    } catch (error) {
      console.error("❌ Erro ao processar webhook do Chatwoot:", error);
      
      // Mesmo em caso de erro, tentar criar um lead com dados mínimos
      try {
        const leadData = {
          nome: "Cliente (webhook falhou)",
          status: LeadStatus.NEW,
          notes: "Lead criado após falha no processamento do webhook",
          position: 0
        };
        
        const newLead = await storage.createLead(leadData);
        console.log("✅ Lead de emergência criado após erro:", newLead);
        
        return res.status(201).json({
          success: true,
          message: "Lead criado apesar de erros no webhook",
          lead: newLead,
          error: "Houve um erro ao processar o webhook, mas o lead foi criado"
        });
      } catch (secondError) {
        console.error("Falha total ao criar lead de emergência:", secondError);
      }
      
      // Não queremos que o Chatwoot receba erros, pois pode parar de enviar webhooks
      return res.status(200).json({ 
        success: false,
        message: "Webhook recebido, mas houve um erro ao processar"
      });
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
