import { 
  admins,
  companies,
  leads, 
  stages,
  type Admin,
  type InsertAdmin,
  type UpdateAdmin,
  type Company,
  type InsertCompany,
  type UpdateCompany,
  type Lead, 
  type InsertLead, 
  type UpdateLead, 
  type Stage,
  type InsertStage,
  type UpdateStage,
  LeadStatus 
} from "@shared/schema";
import { db } from "./db";
import { eq, ilike, and, or, desc, asc } from "drizzle-orm";

export interface IStorage {
  // Métodos relacionados a administradores
  getAdmin(id: number): Promise<any | undefined>;
  getAdminByUsername(username: string): Promise<any | undefined>;
  getAdminByEmail(email: string): Promise<any | undefined>;
  createAdmin(admin: any): Promise<any>;
  updateAdmin(id: number, admin: any): Promise<any>;
  
  // Métodos relacionados a empresas
  getAllCompanies(): Promise<any[]>;
  getCompany(id: number): Promise<any | undefined>;
  getCompanyByToken(token: string): Promise<any | undefined>;
  createCompany(company: any): Promise<any>;
  updateCompany(id: number, company: any): Promise<any>;
  deleteCompany(id: number): Promise<boolean>;
  
  // Métodos relacionados a estágios
  getAllStages(companyId?: number): Promise<Stage[]>;
  getStage(id: number): Promise<Stage | undefined>;
  createStage(stage: InsertStage): Promise<Stage>;
  updateStage(id: number, stage: UpdateStage): Promise<Stage | undefined>;
  deleteStage(id: number): Promise<boolean>;
  reorderStages(stageIds: number[]): Promise<Stage[]>;
  
  // Métodos relacionados a leads
  getAllLeads(companyId?: number): Promise<Lead[]>;
  getLead(id: number): Promise<Lead | undefined>;
  createLead(lead: InsertLead): Promise<Lead>;
  updateLead(id: number, lead: UpdateLead): Promise<Lead | undefined>;
  deleteLead(id: number): Promise<boolean>;
  searchLeads(term: string, companyId?: number): Promise<Lead[]>;
  findLeadByPhone(phone: string, companyId?: number): Promise<Lead | undefined>;
}

export class DatabaseStorage implements IStorage {
  constructor() {
    // Initialize database if needed
    this.initializeDatabase();
  }

  private async initializeDatabase() {
    // Check if we have stages, if not, create default ones
    const existingStages = await db.select().from(stages);
    
    if (existingStages.length === 0) {
      // Create default stages
      const defaultStages = [
        {
          name: LeadStatus.NEW,
          description: "Leads recém-adicionados",
          color: "#4285F4",
          order: 1,
        },
        {
          name: LeadStatus.CONTACTED,
          description: "Leads que já foram contatados",
          color: "#34A853",
          order: 2,
        },
        {
          name: LeadStatus.MEETING,
          description: "Leads com reunião marcada",
          color: "#FBBC05",
          order: 3,
        },
        {
          name: LeadStatus.LOST,
          description: "Leads que não avançaram",
          color: "#EA4335",
          order: 4,
        },
      ];

      for (const stage of defaultStages) {
        await db.insert(stages).values(stage);
      }
      
      // Create some sample leads after stages are created
      const sampleLeads = [
        {
          nome: "John Smith",
          email: "johnsmith@example.com",
          phone: "(123) 456-7890",
          status: LeadStatus.NEW,
          chat_url: "https://app.chatwoot.com/app/accounts/1/conversations/1",
          notes: "",
        },
        {
          nome: "Maria Santos",
          email: "mariasantos@example.com",
          phone: "(987) 654-3210",
          status: LeadStatus.NEW,
          chat_url: "https://app.chatwoot.com/app/accounts/1/conversations/2",
          notes: "",
        },
        {
          nome: "Alex Johnson",
          email: "alex@example.com",
          phone: "(555) 123-4567",
          status: LeadStatus.NEW,
          chat_url: "https://app.chatwoot.com/app/accounts/1/conversations/3",
          notes: "",
        },
        {
          nome: "Robert Miller",
          email: "robert@example.com",
          phone: "(777) 888-9999",
          status: LeadStatus.CONTACTED,
          chat_url: "https://app.chatwoot.com/app/accounts/1/conversations/4",
          notes: "Follow up next week",
        },
        {
          nome: "Emily Wilson",
          email: "emily@example.com",
          phone: "(444) 555-6666",
          status: LeadStatus.CONTACTED,
          chat_url: "https://app.chatwoot.com/app/accounts/1/conversations/5",
          notes: "Interested in premium plan",
        },
        {
          nome: "David Clark",
          email: "david@example.com",
          phone: "(111) 222-3333",
          status: LeadStatus.MEETING,
          chat_url: "https://app.chatwoot.com/app/accounts/1/conversations/6",
          notes: "Meeting on 05/15 at 2pm",
        },
        {
          nome: "Sarah Lee",
          email: "sarah@example.com", 
          phone: "(222) 333-4444",
          status: LeadStatus.MEETING,
          chat_url: "https://app.chatwoot.com/app/accounts/1/conversations/7", 
          notes: "Will demo product features",
        },
        {
          nome: "Michael Brown",
          email: "michael@example.com",
          phone: "(333) 444-5555", 
          status: LeadStatus.LOST,
          chat_url: "https://app.chatwoot.com/app/accounts/1/conversations/8",
          notes: "Went with competitor",
        }
      ];

      for (const lead of sampleLeads) {
        await db.insert(leads).values(lead);
      }
    }
  }

  // Métodos de administrador
  async getAdmin(id: number): Promise<Admin | undefined> {
    const [admin] = await db.select().from(admins).where(eq(admins.id, id));
    return admin || undefined;
  }

  async getAdminByUsername(username: string): Promise<Admin | undefined> {
    const [admin] = await db.select().from(admins).where(eq(admins.username, username));
    return admin || undefined;
  }

  async getAdminByEmail(email: string): Promise<Admin | undefined> {
    const [admin] = await db.select().from(admins).where(eq(admins.email, email));
    return admin || undefined;
  }

  async createAdmin(insertAdmin: InsertAdmin): Promise<Admin> {
    const [admin] = await db
      .insert(admins)
      .values(insertAdmin)
      .returning();
    return admin;
  }

  async updateAdmin(id: number, updateData: UpdateAdmin): Promise<Admin> {
    const [admin] = await db
      .update(admins)
      .set({ ...updateData, updated_at: new Date() })
      .where(eq(admins.id, id))
      .returning();
    return admin;
  }
  
  // Métodos de empresa
  async getAllCompanies(): Promise<Company[]> {
    return db.select().from(companies);
  }

  async getCompany(id: number): Promise<Company | undefined> {
    const [company] = await db.select().from(companies).where(eq(companies.id, id));
    return company;
  }

  async getCompanyByToken(token: string): Promise<Company | undefined> {
    const [company] = await db.select().from(companies).where(eq(companies.webhook_token, token));
    return company;
  }

  async createCompany(insertCompany: InsertCompany & { webhook_token: string; created_by: number }): Promise<Company> {
    const [company] = await db
      .insert(companies)
      .values(insertCompany)
      .returning();
    return company;
  }

  async updateCompany(id: number, updateData: UpdateCompany): Promise<Company> {
    const [company] = await db
      .update(companies)
      .set({ ...updateData, updated_at: new Date() })
      .where(eq(companies.id, id))
      .returning();
    return company;
  }

  async deleteCompany(id: number): Promise<boolean> {
    // Primeiro, excluir todos os leads associados
    await db.delete(leads).where(eq(leads.company_id, id));
    
    // Depois, excluir todos os estágios associados
    await db.delete(stages).where(eq(stages.company_id, id));
    
    // Por fim, excluir a empresa
    const result = await db.delete(companies).where(eq(companies.id, id)).returning();
    return result.length > 0;
  }

  // Lead methods - com suporte para filtro por empresa
  async getAllLeads(companyId?: number): Promise<Lead[]> {
    if (companyId) {
      return await db.select().from(leads).where(eq(leads.company_id, companyId));
    }
    return await db.select().from(leads);
  }

  async getLead(id: number): Promise<Lead | undefined> {
    const [lead] = await db.select().from(leads).where(eq(leads.id, id));
    return lead || undefined;
  }

  async createLead(leadData: InsertLead): Promise<Lead> {
    // Determinar a posição correta para o novo lead (no final da coluna)
    const sameStatusLeads = await db.select()
      .from(leads)
      .where(eq(leads.status, leadData.status || LeadStatus.NEW));
    
    // Calcular a nova posição (maior posição atual + 1 ou 0 se não houver leads)
    let nextPosition = 0;
    if (sameStatusLeads.length > 0) {
      const maxPosition = Math.max(...sameStatusLeads.map(lead => lead.position || 0));
      nextPosition = maxPosition + 1;
    }
    
    // Inserir o lead com a posição calculada
    const [lead] = await db
      .insert(leads)
      .values({
        ...leadData,
        position: nextPosition
      })
      .returning();
    
    return lead;
  }

  async updateLead(id: number, leadData: UpdateLead): Promise<Lead | undefined> {
    // Se estamos atualizando o status e a posição, precisamos garantir que a posição seja mantida
    // na coluna de destino
    if (leadData.status !== undefined && leadData.position !== undefined) {
      console.log(`Atualizando lead ${id} para status ${leadData.status} na posição ${leadData.position}`);
      
      // 1. Precisamos reorganizar os leads na coluna de destino para acomodar o novo lead
      // na posição especificada
      
      // Obter todos os leads no status de destino
      const leadsInDestinationStatus = await db
        .select()
        .from(leads)
        .where(eq(leads.status, leadData.status));
      
      // Atualizar as posições dos leads que estão na posição alvo ou após ela
      for (const lead of leadsInDestinationStatus) {
        if (lead.id !== id && lead.position !== null && lead.position >= leadData.position) {
          await db
            .update(leads)
            .set({ 
              position: lead.position + 1,
              updated_at: new Date() 
            })
            .where(eq(leads.id, lead.id));
        }
      }
    }
    
    // Agora podemos atualizar o lead com as novas informações
    const [updatedLead] = await db
      .update(leads)
      .set({ ...leadData, updated_at: new Date() })
      .where(eq(leads.id, id))
      .returning();
    
    return updatedLead;
  }

  async deleteLead(id: number): Promise<boolean> {
    const [deleted] = await db
      .delete(leads)
      .where(eq(leads.id, id))
      .returning({ id: leads.id });
    return !!deleted;
  }

  async searchLeads(term: string, companyId?: number): Promise<Lead[]> {
    const searchTerm = `%${term}%`;
    
    let query = db
      .select()
      .from(leads)
      .where(
        or(
          ilike(leads.nome, searchTerm),
          ilike(leads.email, searchTerm),
          ilike(leads.phone, searchTerm),
          ilike(leads.notes, searchTerm)
        )
      );
      
    // Adicionar filtro por empresa se necessário
    if (companyId) {
      query = query.where(eq(leads.company_id, companyId));
    }
    
    return await query;
  }
  
  // Encontrar lead por número de telefone (com filtro opcional por empresa)
  async findLeadByPhone(phone: string, companyId?: number): Promise<Lead | undefined> {
    if (!phone) return undefined;
    
    // Normalizar o número de telefone de entrada (remover formatação)
    const normalizedPhone = phone.replace(/\D/g, '');
    if (normalizedPhone.length < 5) return undefined; // Número muito curto, provavelmente inválido
    
    // Buscar todos os leads para comparação
    const allLeads = await db.select().from(leads);
    
    // 1. Tentar encontrar por correspondência exata
    const exactMatch = allLeads.find(lead => 
      lead.phone && lead.phone.replace(/\D/g, '') === normalizedPhone
    );
    if (exactMatch) return exactMatch;
    
    // 2. Se não encontrou, comparar os últimos 9 dígitos
    // Isso ajuda a encontrar números com o mesmo conteúdo mas diferentes códigos de país/região
    const lastDigits = normalizedPhone.slice(-9); // Pegar os últimos 9 dígitos
    
    if (lastDigits.length >= 8) { // Se tiver pelo menos 8 dígitos significativos
      const matchByLastDigits = allLeads.find(lead => 
        lead.phone && lead.phone.replace(/\D/g, '').slice(-9).includes(lastDigits)
      );
      
      if (matchByLastDigits) return matchByLastDigits;
    }
    
    // 3. Se ainda não encontrou, usar uma abordagem mais flexível
    const partialMatch = allLeads.find(lead => {
      if (!lead.phone) return false;
      
      const leadNormalized = lead.phone.replace(/\D/g, '');
      
      // Verificar sobreposição de dígitos (se um número contém o outro)
      return leadNormalized.includes(normalizedPhone) || 
             normalizedPhone.includes(leadNormalized);
    });
    
    return partialMatch; // Pode ser undefined se nenhum match foi encontrado
  }
  
  // Atualizar notas de um lead existente
  async appendLeadNotes(id: number, newNote: string): Promise<Lead | undefined> {
    if (!newNote) return this.getLead(id);
    
    // Obter lead atual
    const lead = await this.getLead(id);
    if (!lead) return undefined;
    
    // Adicionar nova nota com timestamp
    const timestamp = new Date().toLocaleString('pt-BR');
    const updatedNotes = lead.notes 
      ? `${lead.notes}\n\n[${timestamp}] ${newNote}`
      : `[${timestamp}] ${newNote}`;
    
    // Atualizar lead com a nota
    return this.updateLead(id, { notes: updatedNotes });
  }

  // Stage methods - com suporte para filtro por empresa
  async getAllStages(companyId?: number): Promise<Stage[]> {
    let query = db.select().from(stages);
    
    // Adicionar filtro por empresa se necessário
    if (companyId) {
      query = query.where(eq(stages.company_id, companyId));
    }
    
    return await query.orderBy(asc(stages.order));
  }

  async getStage(id: number): Promise<Stage | undefined> {
    const [stage] = await db.select().from(stages).where(eq(stages.id, id));
    return stage || undefined;
  }

  async createStage(stageData: InsertStage): Promise<Stage> {
    // If order is not provided, set it to be the last
    if (!stageData.order) {
      const existingStages = await this.getAllStages();
      stageData.order = existingStages.length > 0 
        ? Math.max(...existingStages.map(s => s.order)) + 1 
        : 1;
    }
    
    const [stage] = await db
      .insert(stages)
      .values(stageData)
      .returning();
    return stage;
  }

  async updateStage(id: number, stageData: UpdateStage): Promise<Stage | undefined> {
    const [updatedStage] = await db
      .update(stages)
      .set({ ...stageData, updated_at: new Date() })
      .where(eq(stages.id, id))
      .returning();
    return updatedStage;
  }

  async deleteStage(id: number): Promise<boolean> {
    // First, check if there are any leads in this stage
    const stage = await this.getStage(id);
    if (!stage) return false;
    
    const leadsInStage = await db
      .select()
      .from(leads)
      .where(eq(leads.status, stage.name));
    
    if (leadsInStage.length > 0) {
      return false;
    }
    
    const [deleted] = await db
      .delete(stages)
      .where(eq(stages.id, id))
      .returning({ id: stages.id });
    return !!deleted;
  }
  
  async reorderStages(stageIds: number[]): Promise<Stage[]> {
    // Update each stage's order
    for (let i = 0; i < stageIds.length; i++) {
      await db
        .update(stages)
        .set({ order: i + 1, updated_at: new Date() })
        .where(eq(stages.id, stageIds[i]));
    }
    
    // Return all stages in the new order
    return this.getAllStages();
  }
}

export const storage = new DatabaseStorage();
