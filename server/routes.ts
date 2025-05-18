import type { Express, Request, Response, NextFunction } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { db } from "./db";
import { 
  insertLeadSchema, 
  updateLeadSchema, 
  insertStageSchema,
  updateStageSchema,
  chatwootWebhookSchema,
  LeadStatus,
  InsertLead,
  Lead,
  insertUserSchema,
  insertCompanySchema,
  users,
  companies
} from "@shared/schema";
import { ZodError } from "zod";
import { chatwootWebhookHandler } from "./chatwootWebhook";
import { 
  hashPassword, 
  verifyPassword, 
  generateToken, 
  isAuthenticated,
  createDefaultAdminIfNeeded
} from "./auth";
import { 
  createCompany, 
  getAllCompanies, 
  getCompanyById,
  updateCompany,
  deleteCompany,
  getWebhookUrl,
  getCompanyAccessUrl
} from "./companyService";
import { eq } from "drizzle-orm";

export async function registerRoutes(app: Express): Promise<Server> {
  // Criar usuário admin padrão se necessário
  await createDefaultAdminIfNeeded();
  
  // Rotas de autenticação
  app.post("/api/auth/login", async (req: Request, res: Response) => {
    try {
      const { username, password } = req.body;
      
      if (!username || !password) {
        return res.status(400).json({ message: "Usuário e senha são obrigatórios" });
      }
      
      // Buscar usuário no banco de dados
      const [user] = await db.select().from(users).where(eq(users.username, username));
      
      if (!user) {
        return res.status(401).json({ message: "Usuário não encontrado" });
      }
      
      // Verificar senha
      const passwordValid = await verifyPassword(password, user.password);
      
      if (!passwordValid) {
        return res.status(401).json({ message: "Senha incorreta" });
      }
      
      // Gerar token JWT
      const token = generateToken(user);
      
      return res.status(200).json({
        message: "Autenticação realizada com sucesso",
        token,
        user: {
          id: user.id,
          username: user.username
        }
      });
    } catch (error) {
      console.error("Erro ao fazer login:", error);
      return res.status(500).json({ message: "Erro ao processar login" });
    }
  });
  
  // Rota para verificar se o usuário está autenticado
  app.get("/api/auth/me", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = req.user.id;
      
      const [user] = await db.select({
        id: users.id,
        username: users.username,
        account_id: users.account_id
      }).from(users).where(eq(users.id, userId));
      
      if (!user) {
        return res.status(404).json({ message: "Usuário não encontrado" });
      }
      
      return res.status(200).json({ user });
    } catch (error) {
      console.error("Erro ao buscar usuário:", error);
      return res.status(500).json({ message: "Erro ao buscar informações do usuário" });
    }
  });
  
  // ROTAS PARA EMPRESAS (COMPANIES) - Apenas usuários autenticados e admin (account_id=1)
  
  // Verificar se o usuário é admin
  const isAdmin = (req: Request, res: Response, next: NextFunction) => {
    const accountId = req.user?.account_id;
    
    if (accountId !== 1) {
      return res.status(403).json({ message: "Acesso restrito a administradores" });
    }
    
    next();
  };
  
  // Listar todas as empresas - apenas admin
  app.get("/api/companies", isAuthenticated, isAdmin, async (req: Request, res: Response) => {
    try {
      const companies = await getAllCompanies();
      
      // Adicionar URLs de webhook e acesso para cada empresa
      const baseUrl = `${req.protocol}://${req.get('host')}`;
      const companiesWithUrls = companies.map(company => ({
        ...company,
        webhook_url: getWebhookUrl(company, baseUrl),
        access_url: getCompanyAccessUrl(company, baseUrl)
      }));
      
      return res.json(companiesWithUrls);
    } catch (error) {
      console.error("Erro ao listar empresas:", error);
      return res.status(500).json({ message: "Erro ao listar empresas" });
    }
  });
  
  // Criar uma nova empresa - apenas admin
  app.post("/api/companies", isAuthenticated, isAdmin, async (req: Request, res: Response) => {
    try {
      const companyData = insertCompanySchema.parse(req.body);
      const newCompany = await createCompany(companyData);
      
      // Adicionar URLs de webhook e acesso
      const baseUrl = `${req.protocol}://${req.get('host')}`;
      const companyWithUrls = {
        ...newCompany,
        webhook_url: getWebhookUrl(newCompany, baseUrl),
        access_url: getCompanyAccessUrl(newCompany, baseUrl)
      };
      
      return res.status(201).json({
        message: "Empresa criada com sucesso",
        company: companyWithUrls
      });
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({ 
          message: "Dados inválidos", 
          errors: error.errors 
        });
      }
      
      console.error("Erro ao criar empresa:", error);
      return res.status(500).json({ message: "Erro ao criar empresa" });
    }
  });
  
  // Obter detalhes de uma empresa - apenas admin
  app.get("/api/companies/:id", isAuthenticated, isAdmin, async (req: Request, res: Response) => {
    try {
      const id = parseInt(req.params.id);
      
      if (isNaN(id)) {
        return res.status(400).json({ message: "ID inválido" });
      }
      
      const company = await getCompanyById(id);
      
      if (!company) {
        return res.status(404).json({ message: "Empresa não encontrada" });
      }
      
      // Adicionar URLs de webhook e acesso
      const baseUrl = `${req.protocol}://${req.get('host')}`;
      const companyWithUrls = {
        ...company,
        webhook_url: getWebhookUrl(company, baseUrl),
        access_url: getCompanyAccessUrl(company, baseUrl)
      };
      
      return res.json(companyWithUrls);
    } catch (error) {
      console.error("Erro ao buscar empresa:", error);
      return res.status(500).json({ message: "Erro ao buscar empresa" });
    }
  });
  
  // Atualizar uma empresa - apenas admin
  app.patch("/api/companies/:id", isAuthenticated, isAdmin, async (req: Request, res: Response) => {
    try {
      const id = parseInt(req.params.id);
      
      if (isNaN(id)) {
        return res.status(400).json({ message: "ID inválido" });
      }
      
      const company = await getCompanyById(id);
      
      if (!company) {
        return res.status(404).json({ message: "Empresa não encontrada" });
      }
      
      const updatedCompany = await updateCompany(id, req.body);
      
      // Adicionar URLs de webhook e acesso
      const baseUrl = `${req.protocol}://${req.get('host')}`;
      const companyWithUrls = {
        ...updatedCompany,
        webhook_url: getWebhookUrl(updatedCompany!, baseUrl),
        access_url: getCompanyAccessUrl(updatedCompany!, baseUrl)
      };
      
      return res.json({
        message: "Empresa atualizada com sucesso",
        company: companyWithUrls
      });
    } catch (error) {
      console.error("Erro ao atualizar empresa:", error);
      return res.status(500).json({ message: "Erro ao atualizar empresa" });
    }
  });
  
  // Deletar uma empresa - apenas admin
  app.delete("/api/companies/:id", isAuthenticated, isAdmin, async (req: Request, res: Response) => {
    try {
      const id = parseInt(req.params.id);
      
      if (isNaN(id)) {
        return res.status(400).json({ message: "ID inválido" });
      }
      
      // Não permitir deletar a empresa admin (id=1)
      if (id === 1) {
        return res.status(403).json({ message: "Não é possível deletar a empresa principal" });
      }
      
      const deleted = await deleteCompany(id);
      
      if (!deleted) {
        return res.status(404).json({ message: "Empresa não encontrada ou não pode ser deletada" });
      }
      
      return res.json({ message: "Empresa deletada com sucesso" });
    } catch (error) {
      console.error("Erro ao deletar empresa:", error);
      return res.status(500).json({ message: "Erro ao deletar empresa" });
    }
  });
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

  // Webhook endpoint para empresa padrão (compatibilidade)
  app.post("/api/webhook/chatwoot", chatwootWebhookHandler);
  
  // Webhook endpoint com suporte a várias empresas
  app.post("/api/webhook/chatwoot/:token", async (req: Request, res: Response) => {
    try {
      const token = req.params.token;
      
      // Buscar a empresa pelo token do webhook
      const [company] = await db
        .select()
        .from(companies)
        .where(eq(companies.webhook_token, token));
      
      if (!company) {
        console.error(`Webhook inválido: token ${token} não encontrado`);
        return res.status(404).json({ 
          success: false, 
          message: "Webhook inválido: empresa não encontrada" 
        });
      }
      
      // Adicionar o account_id da empresa no request para uso no handler
      req.body.account_id = company.id;
      
      // Usar o mesmo handler padrão, que agora usará o account_id
      return chatwootWebhookHandler(req, res);
    } catch (error) {
      console.error("Erro ao processar webhook de empresa:", error);
      return res.status(200).json({ 
        success: false, 
        message: "Webhook recebido, mas ocorreu um erro ao processar" 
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
