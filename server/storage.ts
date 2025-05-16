import { 
  leads, 
  stages,
  type Lead, 
  type InsertLead, 
  type UpdateLead, 
  type Stage,
  type InsertStage,
  type UpdateStage,
  LeadStatus 
} from "@shared/schema";

export interface IStorage {
  getUser(id: number): Promise<any | undefined>;
  getUserByUsername(username: string): Promise<any | undefined>;
  createUser(user: any): Promise<any>;
  
  // Stage-related methods
  getAllStages(): Promise<Stage[]>;
  getStage(id: number): Promise<Stage | undefined>;
  createStage(stage: InsertStage): Promise<Stage>;
  updateStage(id: number, stage: UpdateStage): Promise<Stage | undefined>;
  deleteStage(id: number): Promise<boolean>;
  reorderStages(stageIds: number[]): Promise<Stage[]>;
  
  // Lead-related methods
  getAllLeads(): Promise<Lead[]>;
  getLead(id: number): Promise<Lead | undefined>;
  createLead(lead: InsertLead): Promise<Lead>;
  updateLead(id: number, lead: UpdateLead): Promise<Lead | undefined>;
  deleteLead(id: number): Promise<boolean>;
  searchLeads(term: string): Promise<Lead[]>;
}

export class MemStorage implements IStorage {
  private users: Map<number, any>;
  private leadsStore: Map<number, Lead>;
  private stagesStore: Map<number, Stage>;
  private userCurrentId: number;
  private leadsCurrentId: number;
  private stagesCurrentId: number;

  constructor() {
    this.users = new Map();
    this.leadsStore = new Map();
    this.stagesStore = new Map();
    this.userCurrentId = 1;
    this.leadsCurrentId = 1;
    this.stagesCurrentId = 1;
    
    // Add default stages
    const defaultStages = [
      {
        id: this.stagesCurrentId++,
        name: "Novo Lead",
        description: "Leads recém-adicionados",
        color: "#4285F4", // Blue
        order: 1,
        created_at: new Date(),
        updated_at: new Date()
      },
      {
        id: this.stagesCurrentId++,
        name: "Contato Iniciado",
        description: "Leads que já foram contatados",
        color: "#34A853", // Green
        order: 2,
        created_at: new Date(),
        updated_at: new Date()
      },
      {
        id: this.stagesCurrentId++,
        name: "Reunião Agendada",
        description: "Leads com reunião marcada",
        color: "#FBBC05", // Yellow
        order: 3,
        created_at: new Date(),
        updated_at: new Date()
      },
      {
        id: this.stagesCurrentId++,
        name: "Lead Perdido",
        description: "Leads que não avançaram",
        color: "#EA4335", // Red
        order: 4,
        created_at: new Date(),
        updated_at: new Date()
      }
    ];
    
    defaultStages.forEach(stage => {
      this.stagesStore.set(stage.id, stage);
    });
    
    // Add some sample leads to make it easier to test the UI
    const sampleLeads = [
      {
        id: this.leadsCurrentId++,
        nome: "John Smith",
        email: "johnsmith@example.com",
        phone: "(123) 456-7890",
        status: LeadStatus.NEW,
        chat_url: "https://app.chatwoot.com/app/accounts/1/conversations/1",
        notes: "",
        created_at: new Date(),
        updated_at: new Date()
      },
      {
        id: this.leadsCurrentId++,
        nome: "Maria Santos",
        email: "mariasantos@example.com",
        phone: "(987) 654-3210",
        status: LeadStatus.NEW,
        chat_url: "https://app.chatwoot.com/app/accounts/1/conversations/2",
        notes: "",
        created_at: new Date(),
        updated_at: new Date()
      },
      {
        id: this.leadsCurrentId++,
        nome: "Alex Johnson",
        email: "alex@example.com",
        phone: "(555) 123-4567",
        status: LeadStatus.NEW,
        chat_url: "https://app.chatwoot.com/app/accounts/1/conversations/3",
        notes: "",
        created_at: new Date(),
        updated_at: new Date()
      },
      {
        id: this.leadsCurrentId++,
        nome: "Robert Miller",
        email: "robert@example.com",
        phone: "(777) 888-9999",
        status: LeadStatus.CONTACTED,
        chat_url: "https://app.chatwoot.com/app/accounts/1/conversations/4",
        notes: "Follow up next week",
        created_at: new Date(),
        updated_at: new Date()
      },
      {
        id: this.leadsCurrentId++,
        nome: "Emily Wilson",
        email: "emily@example.com",
        phone: "(444) 555-6666",
        status: LeadStatus.CONTACTED,
        chat_url: "https://app.chatwoot.com/app/accounts/1/conversations/5",
        notes: "Interested in premium plan",
        created_at: new Date(),
        updated_at: new Date()
      },
      {
        id: this.leadsCurrentId++,
        nome: "David Clark",
        email: "david@example.com",
        phone: "(111) 222-3333",
        status: LeadStatus.MEETING,
        chat_url: "https://app.chatwoot.com/app/accounts/1/conversations/6",
        notes: "Meeting on 05/15 at 2pm",
        created_at: new Date(),
        updated_at: new Date()
      },
      {
        id: this.leadsCurrentId++,
        nome: "Sarah Lee",
        email: "sarah@example.com", 
        phone: "(222) 333-4444",
        status: LeadStatus.MEETING,
        chat_url: "https://app.chatwoot.com/app/accounts/1/conversations/7", 
        notes: "Will demo product features",
        created_at: new Date(),
        updated_at: new Date()
      },
      {
        id: this.leadsCurrentId++,
        nome: "Michael Brown",
        email: "michael@example.com",
        phone: "(333) 444-5555", 
        status: LeadStatus.LOST,
        chat_url: "https://app.chatwoot.com/app/accounts/1/conversations/8",
        notes: "Went with competitor",
        created_at: new Date(),
        updated_at: new Date()
      }
    ];
    
    sampleLeads.forEach(lead => {
      this.leadsStore.set(lead.id, lead);
    });
  }

  // User methods
  async getUser(id: number): Promise<any | undefined> {
    return this.users.get(id);
  }

  async getUserByUsername(username: string): Promise<any | undefined> {
    return Array.from(this.users.values()).find(
      (user) => user.username === username,
    );
  }

  async createUser(insertUser: any): Promise<any> {
    const id = this.userCurrentId++;
    const user = { ...insertUser, id };
    this.users.set(id, user);
    return user;
  }

  // Lead methods
  async getAllLeads(): Promise<Lead[]> {
    return Array.from(this.leadsStore.values());
  }

  async getLead(id: number): Promise<Lead | undefined> {
    return this.leadsStore.get(id);
  }

  async createLead(leadData: InsertLead): Promise<Lead> {
    const id = this.leadsCurrentId++;
    const now = new Date();
    const lead: Lead = {
      ...leadData,
      id,
      status: leadData.status || LeadStatus.NEW, // Ensure status is never undefined
      email: leadData.email || null,
      phone: leadData.phone || null,
      notes: leadData.notes || null,
      chat_url: leadData.chat_url || null,
      created_at: now,
      updated_at: now
    };
    this.leadsStore.set(id, lead);
    return lead;
  }

  async updateLead(id: number, leadData: UpdateLead): Promise<Lead | undefined> {
    const existingLead = this.leadsStore.get(id);
    if (!existingLead) {
      return undefined;
    }

    const updatedLead: Lead = {
      ...existingLead,
      ...leadData,
      updated_at: new Date()
    };

    this.leadsStore.set(id, updatedLead);
    return updatedLead;
  }

  async deleteLead(id: number): Promise<boolean> {
    return this.leadsStore.delete(id);
  }

  async searchLeads(term: string): Promise<Lead[]> {
    const searchTerm = term.toLowerCase();
    return Array.from(this.leadsStore.values()).filter(lead => 
      lead.nome.toLowerCase().includes(searchTerm) ||
      (lead.email && lead.email.toLowerCase().includes(searchTerm)) ||
      (lead.phone && lead.phone.toLowerCase().includes(searchTerm))
    );
  }

  // Stage methods
  async getAllStages(): Promise<Stage[]> {
    // Return stages sorted by order
    return Array.from(this.stagesStore.values()).sort((a, b) => a.order - b.order);
  }

  async getStage(id: number): Promise<Stage | undefined> {
    return this.stagesStore.get(id);
  }

  async createStage(stageData: InsertStage): Promise<Stage> {
    const id = this.stagesCurrentId++;
    const now = new Date();
    
    // Set the order to be the last if not specified
    if (!stageData.order) {
      const stages = await this.getAllStages();
      stageData.order = stages.length > 0 ? Math.max(...stages.map(s => s.order)) + 1 : 1;
    }
    
    const stage: Stage = {
      ...stageData,
      id,
      name: stageData.name,
      color: stageData.color || "#4285F4",
      description: stageData.description || null,
      order: stageData.order,
      created_at: now,
      updated_at: now
    };
    
    this.stagesStore.set(id, stage);
    return stage;
  }

  async updateStage(id: number, stageData: UpdateStage): Promise<Stage | undefined> {
    const existingStage = this.stagesStore.get(id);
    if (!existingStage) {
      return undefined;
    }

    const updatedStage: Stage = {
      ...existingStage,
      ...stageData,
      updated_at: new Date()
    };

    this.stagesStore.set(id, updatedStage);
    return updatedStage;
  }

  async deleteStage(id: number): Promise<boolean> {
    // Only allow deletion if no leads are in this stage
    const stageName = this.stagesStore.get(id)?.name;
    if (stageName) {
      const leadsInStage = Array.from(this.leadsStore.values()).filter(
        lead => lead.status === stageName
      );
      
      if (leadsInStage.length > 0) {
        // Can't delete a stage with leads
        return false;
      }
    }
    
    return this.stagesStore.delete(id);
  }

  async reorderStages(stageIds: number[]): Promise<Stage[]> {
    // Reorder stages based on the provided array of IDs
    // Each ID in the array will be assigned an order based on its position
    const stages = await this.getAllStages();
    const stageMap = new Map<number, Stage>();
    
    stages.forEach(stage => {
      stageMap.set(stage.id, stage);
    });
    
    // Update order for each stage in the provided stageIds array
    stageIds.forEach((id, index) => {
      const stage = stageMap.get(id);
      if (stage) {
        stage.order = index + 1;
        stage.updated_at = new Date();
        this.stagesStore.set(id, stage);
      }
    });
    
    return this.getAllStages();
  }
}

export const storage = new MemStorage();
