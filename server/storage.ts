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
  getAllAdmins(): Promise<Admin[]>;
  getAdmin(id: number): Promise<Admin | undefined>;
  getAdminByUsername(username: string): Promise<Admin | undefined>;
  getAdminByEmail(email: string): Promise<Admin | undefined>;
  createAdmin(admin: InsertAdmin): Promise<Admin>;
  updateAdmin(id: number, admin: UpdateAdmin): Promise<Admin>;
  
  // Métodos relacionados a empresas
  getAllCompanies(): Promise<Company[]>;
  getCompany(id: number): Promise<Company | undefined>;
  getCompanyByToken(token: string): Promise<Company | undefined>;
  createCompany(company: InsertCompany & { webhook_token: string; created_by: number }): Promise<Company>;
  updateCompany(id: number, company: UpdateCompany): Promise<Company>;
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
    // Inicializar banco de dados se necessário
    this.initializeDatabase();
  }

  private async initializeDatabase() {
    // Não precisamos mais inicializar estágios ou leads de exemplo aqui
    // Os estágios serão criados para cada empresa quando ela for criada
    console.log("Banco de dados inicializado com sucesso");
  }

  // ============= MÉTODOS PARA ADMINISTRADORES =============
  
  async getAllAdmins(): Promise<Admin[]> {
    try {
      const adminsData = await db.select().from(admins);
      return adminsData;
    } catch (error) {
      console.error("Erro ao obter administradores:", error);
      return [];
    }
  }
  
  async getAdmin(id: number): Promise<Admin | undefined> {
    try {
      const [admin] = await db.select().from(admins).where(eq(admins.id, id));
      return admin;
    } catch (error) {
      console.error(`Erro ao obter administrador ${id}:`, error);
      return undefined;
    }
  }

  async getAdminByUsername(username: string): Promise<Admin | undefined> {
    try {
      const [admin] = await db.select().from(admins).where(eq(admins.username, username));
      return admin;
    } catch (error) {
      console.error(`Erro ao obter administrador por username ${username}:`, error);
      return undefined;
    }
  }

  async getAdminByEmail(email: string): Promise<Admin | undefined> {
    try {
      const [admin] = await db.select().from(admins).where(eq(admins.email, email));
      return admin;
    } catch (error) {
      console.error(`Erro ao obter administrador por email ${email}:`, error);
      return undefined;
    }
  }

  async createAdmin(insertAdmin: InsertAdmin): Promise<Admin> {
    try {
      const [admin] = await db
        .insert(admins)
        .values(insertAdmin)
        .returning();
      return admin;
    } catch (error) {
      console.error("Erro ao criar administrador:", error);
      throw error;
    }
  }

  async updateAdmin(id: number, updateData: UpdateAdmin): Promise<Admin> {
    try {
      const [admin] = await db
        .update(admins)
        .set({ ...updateData, updated_at: new Date() })
        .where(eq(admins.id, id))
        .returning();
      return admin;
    } catch (error) {
      console.error(`Erro ao atualizar administrador ${id}:`, error);
      throw error;
    }
  }
  
  // ============= MÉTODOS PARA EMPRESAS =============
  
  async getAllCompanies(): Promise<Company[]> {
    try {
      const companiesData = await db.select().from(companies);
      return companiesData;
    } catch (error) {
      console.error("Erro ao obter empresas:", error);
      return [];
    }
  }

  async getCompany(id: number): Promise<Company | undefined> {
    try {
      const [company] = await db.select().from(companies).where(eq(companies.id, id));
      return company;
    } catch (error) {
      console.error(`Erro ao obter empresa ${id}:`, error);
      return undefined;
    }
  }

  async getCompanyByToken(token: string): Promise<Company | undefined> {
    try {
      const [company] = await db.select().from(companies).where(eq(companies.webhook_token, token));
      return company;
    } catch (error) {
      console.error(`Erro ao obter empresa por token:`, error);
      return undefined;
    }
  }

  async createCompany(insertCompany: InsertCompany & { webhook_token: string; created_by: number }): Promise<Company> {
    try {
      const [company] = await db
        .insert(companies)
        .values(insertCompany)
        .returning();
      return company;
    } catch (error) {
      console.error("Erro ao criar empresa:", error);
      throw error;
    }
  }

  async updateCompany(id: number, updateData: UpdateCompany): Promise<Company> {
    try {
      const [company] = await db
        .update(companies)
        .set({ ...updateData, updated_at: new Date() })
        .where(eq(companies.id, id))
        .returning();
      return company;
    } catch (error) {
      console.error(`Erro ao atualizar empresa ${id}:`, error);
      throw error;
    }
  }

  async deleteCompany(id: number): Promise<boolean> {
    try {
      // Primeiro verificar se existem leads associados a esta empresa
      const existingLeads = await db.select().from(leads).where(eq(leads.company_id, id));
      
      if (existingLeads.length > 0) {
        console.error(`Não é possível excluir empresa ${id} - existem ${existingLeads.length} leads associados`);
        return false;
      }
      
      // Excluir estágios associados à empresa
      await db.delete(stages).where(eq(stages.company_id, id));
      
      // Excluir a empresa
      const result = await db.delete(companies).where(eq(companies.id, id)).returning();
      
      return result.length > 0;
    } catch (error) {
      console.error(`Erro ao excluir empresa ${id}:`, error);
      return false;
    }
  }

  // ============= MÉTODOS PARA LEADS =============

  async getAllLeads(companyId?: number): Promise<Lead[]> {
    try {
      if (companyId) {
        return await db.select().from(leads).where(eq(leads.company_id, companyId));
      }
      return await db.select().from(leads);
    } catch (error) {
      console.error("Erro ao obter leads:", error);
      return [];
    }
  }

  async getLead(id: number): Promise<Lead | undefined> {
    try {
      const [lead] = await db.select().from(leads).where(eq(leads.id, id));
      return lead;
    } catch (error) {
      console.error(`Erro ao obter lead ${id}:`, error);
      return undefined;
    }
  }

  async createLead(leadData: InsertLead): Promise<Lead> {
    try {
      // Determinar a posição correta para o novo lead (no final da coluna)
      const sameStatusLeads = await db.select()
        .from(leads)
        .where(and(
          eq(leads.status, leadData.status || LeadStatus.NEW),
          eq(leads.company_id, leadData.company_id)
        ));
      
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
    } catch (error) {
      console.error("Erro ao criar lead:", error);
      throw error;
    }
  }

  async updateLead(id: number, leadData: UpdateLead): Promise<Lead | undefined> {
    try {
      // Se estamos atualizando o status e a posição, precisamos garantir que a posição seja mantida
      // na coluna de destino
      if (leadData.status !== undefined && leadData.position !== undefined) {
        console.log(`Atualizando lead ${id} para status ${leadData.status} na posição ${leadData.position}`);
        
        // Obter o lead atual para pegar o company_id
        const currentLead = await this.getLead(id);
        if (!currentLead) {
          throw new Error(`Lead ${id} não encontrado`);
        }
        
        // Obter todos os leads no status de destino da mesma empresa
        const leadsInDestinationStatus = await db
          .select()
          .from(leads)
          .where(and(
            eq(leads.status, leadData.status),
            eq(leads.company_id, currentLead.company_id)
          ));
        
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
    } catch (error) {
      console.error(`Erro ao atualizar lead ${id}:`, error);
      return undefined;
    }
  }

  async deleteLead(id: number): Promise<boolean> {
    try {
      const [deleted] = await db
        .delete(leads)
        .where(eq(leads.id, id))
        .returning({ id: leads.id });
      return !!deleted;
    } catch (error) {
      console.error(`Erro ao excluir lead ${id}:`, error);
      return false;
    }
  }

  async searchLeads(term: string, companyId?: number): Promise<Lead[]> {
    try {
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
    } catch (error) {
      console.error(`Erro ao pesquisar leads com termo '${term}':`, error);
      return [];
    }
  }
  
  async findLeadByPhone(phone: string, companyId?: number): Promise<Lead | undefined> {
    try {
      if (!phone) return undefined;
      
      // Normalizar o número de telefone de entrada (remover formatação)
      const normalizedPhone = phone.replace(/\D/g, '');
      if (normalizedPhone.length < 5) return undefined; // Número muito curto, provavelmente inválido
      
      // Buscar leads com filtro de empresa (se fornecido)
      let query = db.select().from(leads);
      
      if (companyId) {
        query = query.where(eq(leads.company_id, companyId));
      }
      
      const companyLeads = await query;
      
      // Tentar encontrar por correspondência exata
      const exactMatch = companyLeads.find(lead => 
        lead.phone && lead.phone.replace(/\D/g, '') === normalizedPhone
      );
      
      if (exactMatch) return exactMatch;
      
      // Se não encontrou, comparar os últimos 9 dígitos
      const lastDigits = normalizedPhone.slice(-9); // Pegar os últimos 9 dígitos
      
      if (lastDigits.length >= 8) { // Se tiver pelo menos 8 dígitos significativos
        const matchByLastDigits = companyLeads.find(lead => 
          lead.phone && lead.phone.replace(/\D/g, '').slice(-9).includes(lastDigits)
        );
        
        if (matchByLastDigits) return matchByLastDigits;
      }
      
      // Se ainda não encontrou, usar uma abordagem mais flexível
      const partialMatch = companyLeads.find(lead => {
        if (!lead.phone) return false;
        
        const leadNormalized = lead.phone.replace(/\D/g, '');
        
        // Verificar sobreposição de dígitos (se um número contém o outro)
        return leadNormalized.includes(normalizedPhone) || 
               normalizedPhone.includes(leadNormalized);
      });
      
      return partialMatch;
    } catch (error) {
      console.error(`Erro ao buscar lead por telefone '${phone}':`, error);
      return undefined;
    }
  }

  // ============= MÉTODOS PARA ESTÁGIOS =============
  
  async getAllStages(companyId?: number): Promise<Stage[]> {
    try {
      let query = db.select().from(stages);
      
      // Adicionar filtro por empresa se necessário
      if (companyId) {
        query = query.where(eq(stages.company_id, companyId));
      }
      
      return await query.orderBy(asc(stages.order));
    } catch (error) {
      console.error("Erro ao obter estágios:", error);
      return [];
    }
  }

  async getStage(id: number): Promise<Stage | undefined> {
    try {
      const [stage] = await db.select().from(stages).where(eq(stages.id, id));
      return stage;
    } catch (error) {
      console.error(`Erro ao obter estágio ${id}:`, error);
      return undefined;
    }
  }

  async createStage(stageData: InsertStage): Promise<Stage> {
    try {
      // Se a ordem não for fornecida, definir como a última
      if (!stageData.order) {
        // Buscar estágios da mesma empresa
        const existingStages = await this.getAllStages(stageData.company_id);
        stageData.order = existingStages.length > 0 
          ? Math.max(...existingStages.map(s => s.order)) + 1 
          : 1;
      }
      
      const [stage] = await db
        .insert(stages)
        .values(stageData)
        .returning();
      return stage;
    } catch (error) {
      console.error("Erro ao criar estágio:", error);
      throw error;
    }
  }

  async updateStage(id: number, stageData: UpdateStage): Promise<Stage | undefined> {
    try {
      const [updatedStage] = await db
        .update(stages)
        .set({ ...stageData, updated_at: new Date() })
        .where(eq(stages.id, id))
        .returning();
      return updatedStage;
    } catch (error) {
      console.error(`Erro ao atualizar estágio ${id}:`, error);
      return undefined;
    }
  }

  async deleteStage(id: number): Promise<boolean> {
    try {
      // Primeiro, verificar se existem leads neste estágio
      const stage = await this.getStage(id);
      if (!stage) return false;
      
      const leadsInStage = await db
        .select()
        .from(leads)
        .where(eq(leads.status, stage.name));
      
      if (leadsInStage.length > 0) {
        console.error(`Não é possível excluir o estágio ${id} - existem ${leadsInStage.length} leads associados`);
        return false;
      }
      
      const [deleted] = await db
        .delete(stages)
        .where(eq(stages.id, id))
        .returning({ id: stages.id });
      return !!deleted;
    } catch (error) {
      console.error(`Erro ao excluir estágio ${id}:`, error);
      return false;
    }
  }
  
  async reorderStages(stageIds: number[]): Promise<Stage[]> {
    try {
      // Atualizar a ordem de cada estágio
      for (let i = 0; i < stageIds.length; i++) {
        await db
          .update(stages)
          .set({ order: i + 1, updated_at: new Date() })
          .where(eq(stages.id, stageIds[i]));
      }
      
      // Retornar todos os estágios na nova ordem
      return this.getAllStages();
    } catch (error) {
      console.error("Erro ao reordenar estágios:", error);
      throw error;
    }
  }
}

export const storage = new DatabaseStorage();