import { apiRequest } from "./queryClient";
import { Lead, InsertLead, UpdateLead } from "@shared/schema";

// API functions for leads
export const leadsApi = {
  // Get all leads
  getAll: async (): Promise<Lead[]> => {
    const res = await apiRequest("GET", "/api/leads");
    return res.json();
  },

  // Get a single lead
  getById: async (id: number): Promise<Lead> => {
    const res = await apiRequest("GET", `/api/leads/${id}`);
    return res.json();
  },

  // Create a new lead
  create: async (leadData: InsertLead): Promise<Lead> => {
    const res = await apiRequest("POST", "/api/leads", leadData);
    return res.json();
  },

  // Update an existing lead
  update: async (id: number, leadData: UpdateLead): Promise<Lead> => {
    const res = await apiRequest("PATCH", `/api/leads/${id}`, leadData);
    return res.json();
  },

  // Delete a lead
  delete: async (id: number): Promise<void> => {
    await apiRequest("DELETE", `/api/leads/${id}`);
  },

  // Search for leads
  search: async (term: string): Promise<Lead[]> => {
    const res = await apiRequest("GET", `/api/leads/search/${term}`);
    return res.json();
  },
};
