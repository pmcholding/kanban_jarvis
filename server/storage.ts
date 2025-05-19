import { 
  users,
  leads, 
  stages,
  type User,
  type InsertUser,
  type Lead, 
  type InsertLead, 
  type UpdateLead, 
  type Stage,
  type InsertStage,
  type UpdateStage,
  LeadStatus 
} from "@shared/schema";
import { db } from "./db";
import { eq, ilike, and, or, desc, asc, sql } from "drizzle-orm";

export interface IStorage {
  getUser(id: number): Promise<any | undefined>;
  getUserByUsername(username: string): Promise<any | undefined>;
  createUser(user: any): Promise<any>;
  
  // Stage-related methods
  getAllStages(accountId?: string): Promise<Stage[]>;
  getStage(id: number): Promise<Stage | undefined>;
  createStage(stage: InsertStage): Promise<Stage>;
  updateStage(id: number, stage: UpdateStage): Promise<Stage | undefined>;
  deleteStage(id: number): Promise<boolean>;
  reorderStages(stageIds: number[]): Promise<Stage[]>;
  
  // Lead-related methods
  getAllLeads(accountId?: string): Promise<Lead[]>;
  getLead(id: number): Promise<Lead | undefined>;
  createLead(lead: InsertLead): Promise<Lead>;
  updateLead(id: number, lead: UpdateLead): Promise<Lead | undefined>;
  deleteLead(id: number): Promise<boolean>;
  searchLeads(term: string): Promise<Lead[]>;
  findLeadByPhone(phone: string): Promise<Lead | undefined>;
  appendLeadNotes(id: number, newNote: string): Promise<Lead | undefined>;
}

export class DatabaseStorage implements IStorage {
  constructor() {
    // Initialize database if needed
    this.initializeDatabase();
  }

  private async initializeDatabase() {
    try {
      // Verificar se a tabela existe antes de tentar acessá-la
      const tableCheck = await db.execute(sql`
        SELECT EXISTS (
          SELECT FROM information_schema.tables 
          WHERE table_schema = 'public' AND table_name = 'stages'
        )
      `);
      
      // Se a tabela não existir, não fazemos nada
      if (!tableCheck.rows[0].exists) {
        console.log("Tabela 'stages' não encontrada. Pulando inicialização.");
        return;
      }
      
      // Verificar se existem estágios
      const stagesQuery = await db.execute(sql`SELECT COUNT(*) FROM stages`);
      const stagesCount = parseInt(stagesQuery.rows[0].count);
      
      if (stagesCount === 0) {
        console.log("Criando estágios padrão...");
        
        // Verificar se a coluna account_id existe
        const hasAccountId = await this.columnExists('stages', 'account_id');
        
        // Criar estágios padrão usando SQL direto para maior segurança
        const defaultStages = [
          {
            name: LeadStatus.NEW,
            description: "Leads recém-adicionados",
            color: "#4285F4",
            order: 1,
          },
          {
            name: LeadStatus.CONTACTED,
            description: "Primeiro contato feito",
            color: "#0F9D58",
            order: 2,
          },
          {
            name: LeadStatus.MEETING,
            description: "Reunião agendada",
            color: "#F4B400",
            order: 3,
          },
          {
            name: LeadStatus.LOST,
            description: "Lead perdido",
            color: "#DB4437",
            order: 4,
          },
        ];
        
        for (const stage of defaultStages) {
          if (hasAccountId) {
            await db.execute(sql`
              INSERT INTO stages (name, description, color, "order", account_id) 
              VALUES (${stage.name}, ${stage.description}, ${stage.color}, ${stage.order}, '1')
            `);
          } else {
            await db.execute(sql`
              INSERT INTO stages (name, description, color, "order") 
              VALUES (${stage.name}, ${stage.description}, ${stage.color}, ${stage.order})
            `);
          }
        }
        console.log("✅ Estágios padrão criados com sucesso");
      }
    } catch (error) {
      console.warn("Aviso durante inicialização do banco de dados:", error);
      // Não lançamos o erro para permitir que o servidor continue funcionando
      // durante o processo de migração
    }
  }
  
  // Função auxiliar para verificar se uma coluna existe
  private async columnExists(table: string, column: string): Promise<boolean> {
    try {
      const result = await db.execute(sql`
        SELECT column_name FROM information_schema.columns 
        WHERE table_name = ${table} AND column_name = ${column}
      `);
      return result.rows.length > 0;
    } catch (error) {
      console.error(`Erro ao verificar coluna ${column} na tabela ${table}:`, error);
      return false;
    }
  }

  // User methods
  async getUser(id: number): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user || undefined;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.username, username));
    return user || undefined;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await db
      .insert(users)
      .values(insertUser)
      .returning();
    return user;
  }

  // Lead methods
  async getAllLeads(accountId: string = "1"): Promise<Lead[]> {
    return await db
      .select()
      .from(leads)
      .where(accountId !== "all" ? eq(leads.account_id, accountId) : undefined)
      .orderBy(asc(leads.position));
  }
  
  async getLead(id: number): Promise<Lead | undefined> {
    const [lead] = await db.select().from(leads).where(eq(leads.id, id));
    return lead || undefined;
  }
  
  async createLead(leadData: InsertLead): Promise<Lead> {
    // Determinar o stage_id baseado no status (para compatibilidade) ou usar o stage_id fornecido
    let stageId = leadData.stage_id;
    
    // Se não tiver stage_id mas tiver status, tentamos relacionar com um estágio existente
    if (!stageId && leadData.status) {
      // Buscar todos os estágios da conta
      const allStages = await db.select().from(stages);
      
      // Filtrar estágios correspondentes ao status e account_id
      const matchingStage = allStages.find(stage => 
        stage.name === leadData.status && 
        stage.account_id === (leadData.account_id || "1")
      );
      
      if (matchingStage) {
        stageId = matchingStage.id;
      } else {
        // Se não encontrou, pega o primeiro estágio da conta
        const firstStage = allStages
          .filter(stage => stage.account_id === (leadData.account_id || "1"))
          .sort((a, b) => a.order - b.order)[0];
          
        stageId = firstStage?.id;
      }
    }
    
    // Buscar todos os leads para calcular a posição
    const allLeads = await db.select().from(leads);
    
    // Filtrar os leads do mesmo estágio
    const sameStageLeads = allLeads
      .filter(lead => 
        (stageId ? lead.stage_id === stageId : lead.status === leadData.status) && 
        lead.account_id === (leadData.account_id || "1")
      )
      .sort((a, b) => (b.position || 0) - (a.position || 0));
    
    // Calcular a próxima posição
    let nextPosition = 0;
    if (sameStageLeads.length > 0) {
      nextPosition = (sameStageLeads[0].position || 0) + 1;
    }
    
    // Inserir o lead com a posição calculada e o stage_id
    const [newLead] = await db
      .insert(leads)
      .values({ 
        ...leadData, 
        stage_id: stageId,
        position: nextPosition 
      })
      .returning();
      
    return newLead;
  }
  
  async updateLead(id: number, leadData: UpdateLead): Promise<Lead | undefined> {
    // Obter o lead atual
    const [currentLead] = await db
      .select()
      .from(leads)
      .where(eq(leads.id, id));
      
    if (!currentLead) {
      return undefined;
    }
    
    // Processar atualização de stage_id ou status (para compatibilidade)
    let stageChanged = false;
    let newStageId = currentLead.stage_id;
    
    // Se stage_id foi fornecido diretamente
    if (leadData.stage_id !== undefined && leadData.stage_id !== currentLead.stage_id) {
      newStageId = leadData.stage_id;
      stageChanged = true;
    } 
    // Se status foi fornecido (para compatibilidade)
    else if (leadData.status && leadData.status !== currentLead.status) {
      // Buscar todos os estágios
      const allStages = await db.select().from(stages);
      
      // Filtrar o estágio correspondente ao status
      const matchingStage = allStages.find(stage => 
        stage.name === leadData.status && 
        stage.account_id === currentLead.account_id
      );
      
      if (matchingStage) {
        newStageId = matchingStage.id;
        stageChanged = true;
      }
    }
    
    // Se o estágio mudou, precisamos atualizar a posição
    if (stageChanged) {
      // Buscar todos os leads
      const allLeads = await db.select().from(leads);
      
      // Filtrar os leads no estágio de destino
      const leadsInDestinationStage = allLeads
        .filter(lead => 
          lead.stage_id === newStageId &&
          lead.account_id === currentLead.account_id
        )
        .sort((a, b) => (b.position || 0) - (a.position || 0));
      
      // Se não definimos uma posição no leadData, calcular a posição com base nos leads existentes
      if (!leadData.position) {
        if (leadsInDestinationStage.length > 0) {
          leadData.position = (leadsInDestinationStage[0].position || 0) + 1;
        } else {
          leadData.position = 0;
        }
      }
    
      // Atualizar as posições dos leads que estão na posição alvo ou após ela
      for (const lead of leadsInDestinationStage) {
        if (lead.id !== id && lead.position !== null && leadData.position !== null && lead.position >= leadData.position) {
          await db
            .update(leads)
            .set({ 
              position: (lead.position || 0) + 1,
              updated_at: new Date() 
            })
            .where(eq(leads.id, lead.id));
        }
      }
      
      // Atualizar o stage_id no leadData
      leadData.stage_id = newStageId;
      
      // Além disso, vamos atualizar o status para manter compatibilidade
      if (newStageId) {
        const allStages = await db.select().from(stages);
        const stage = allStages.find(s => s.id === newStageId);
        if (stage) {
          leadData.status = stage.name;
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
    try {
      await db.delete(leads).where(eq(leads.id, id));
      return true;
    } catch (error) {
      console.error("Erro ao excluir lead:", error);
      return false;
    }
  }
  
  async searchLeads(term: string): Promise<Lead[]> {
    if (!term || term.trim() === "") {
      return this.getAllLeads();
    }
    
    const searchTerm = `%${term}%`;
    
    return await db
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
  }
  
  // Encontrar lead por número de telefone
  async findLeadByPhone(phone: string): Promise<Lead | undefined> {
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

  // Stage methods
  async getAllStages(accountId: string = "1"): Promise<Stage[]> {
    return await db
      .select()
      .from(stages)
      .where(accountId !== "all" ? eq(stages.account_id, accountId) : undefined)
      .orderBy(asc(stages.order));
  }
  
  async getStage(id: number): Promise<Stage | undefined> {
    const [stage] = await db.select().from(stages).where(eq(stages.id, id));
    return stage || undefined;
  }
  
  async createStage(stageData: InsertStage): Promise<Stage> {
    // Buscar último estágio para calcular a ordem
    const lastStage = await db
      .select()
      .from(stages)
      .orderBy(desc(stages.order))
      .limit(1);
    
    // Calcular a próxima ordem
    const nextOrder = lastStage.length > 0 ? lastStage[0].order + 1 : 1;
    
    // Inserir o estágio com a ordem calculada
    const [newStage] = await db
      .insert(stages)
      .values({ ...stageData, order: nextOrder })
      .returning();
      
    return newStage;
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
    try {
      await db.delete(stages).where(eq(stages.id, id));
      return true;
    } catch (error) {
      console.error("Erro ao excluir estágio:", error);
      return false;
    }
  }
  
  async reorderStages(stageIds: number[]): Promise<Stage[]> {
    const result: Stage[] = [];
    
    // Atualizar a ordem de cada estágio
    for (let i = 0; i < stageIds.length; i++) {
      const id = stageIds[i];
      const [updatedStage] = await db
        .update(stages)
        .set({ order: i + 1 })
        .where(eq(stages.id, id))
        .returning();
      
      result.push(updatedStage);
    }
    
    return result;
  }
}

export const storage = new DatabaseStorage();