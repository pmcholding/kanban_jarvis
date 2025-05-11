import { leads, type Lead, type InsertLead, type UpdateLead, LeadStatus } from "@shared/schema";

export interface IStorage {
  getUser(id: number): Promise<any | undefined>;
  getUserByUsername(username: string): Promise<any | undefined>;
  createUser(user: any): Promise<any>;
  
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
  private userCurrentId: number;
  private leadsCurrentId: number;

  constructor() {
    this.users = new Map();
    this.leadsStore = new Map();
    this.userCurrentId = 1;
    this.leadsCurrentId = 1;
    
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
      lead.email.toLowerCase().includes(searchTerm) ||
      lead.phone.toLowerCase().includes(searchTerm)
    );
  }
}

export const storage = new MemStorage();
