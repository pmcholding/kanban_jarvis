import {
  createContext,
  useContext,
  useState,
  useEffect,
  ReactNode,
} from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { leadsApi } from "@/lib/api";
import { Lead, InsertLead, UpdateLead } from "@shared/schema";
import { useToast } from "@/hooks/use-toast";

type LeadContextType = {
  leads: Lead[];
  isLoading: boolean;
  error: Error | null;
  createLead: (leadData: InsertLead) => Promise<Lead>;
  updateLead: (id: number, leadData: UpdateLead) => Promise<Lead>;
  updateLeadStatus: (id: number, status: string, position?: number) => Promise<Lead>;
  reorderLeads: (result: any) => Promise<void>;
  deleteLead: (id: number) => Promise<void>;
  searchLeads: (term: string) => Promise<Lead[]>;
  refreshLeads: () => void;
};

const LeadContext = createContext<LeadContextType | undefined>(undefined);

export function LeadProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  // Fetch all leads
  const {
    data = [],
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ["/api/leads"],
  });

  // Create lead mutation
  const createLeadMutation = useMutation({
    mutationFn: async (leadData: InsertLead) => {
      const res = await apiRequest("POST", "/api/leads", leadData);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/leads"] });
    },
  });

  // Update lead mutation
  const updateLeadMutation = useMutation({
    mutationFn: async ({ id, leadData }: { id: number; leadData: UpdateLead }) => {
      const res = await apiRequest("PATCH", `/api/leads/${id}`, leadData);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/leads"] });
    },
  });

  // Delete lead mutation
  const deleteLeadMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/leads/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/leads"] });
    },
  });

  // Create a new lead
  const createLead = async (leadData: InsertLead): Promise<Lead> => {
    try {
      return await createLeadMutation.mutateAsync(leadData);
    } catch (error) {
      console.error("Error creating lead:", error);
      toast({
        title: "Error",
        description: "Failed to create lead",
        variant: "destructive",
      });
      throw error;
    }
  };

  // Update an existing lead
  const updateLead = async (id: number, leadData: UpdateLead): Promise<Lead> => {
    try {
      return await updateLeadMutation.mutateAsync({ id, leadData });
    } catch (error) {
      console.error("Error updating lead:", error);
      toast({
        title: "Error",
        description: "Failed to update lead",
        variant: "destructive",
      });
      throw error;
    }
  };

  // Update just the status of a lead (for drag and drop) with optional position
  const updateLeadStatus = async (id: number, status: string, position?: number): Promise<Lead> => {
    try {
      // Optimistic update for more responsive UI
      queryClient.setQueryData(["/api/leads"], (oldData: Lead[] = []) => {
        return oldData.map(lead => 
          lead.id === id ? { ...lead, status } : lead
        );
      });
      
      return await updateLeadMutation.mutateAsync({ id, leadData: { status } });
    } catch (error) {
      console.error("Error updating lead status:", error);
      toast({
        title: "Error",
        description: "Failed to update lead status",
        variant: "destructive",
      });
      throw error;
    }
  };
  
  // Handle reordering of leads using react-beautiful-dnd
  const reorderLeads = async (result: any): Promise<void> => {
    const { source, destination, draggableId } = result;
    
    // If dropped outside of a droppable area
    if (!destination) return;
    
    // Get all leads (need to use the current data from the query, not leads prop)
    const currentLeads = queryClient.getQueryData<Lead[]>(["/api/leads"]) || [];
    const allLeads = [...currentLeads];
    
    // Find the lead being moved - we need to use the draggableId (lead id) to ensure
    // we're getting the right lead even when filtering search results
    const leadId = parseInt(draggableId.replace('lead-', ''), 10);
    const movedLeadIndex = allLeads.findIndex(lead => lead.id === leadId);
    
    if (movedLeadIndex === -1) {
      console.error("Could not find lead with ID:", leadId);
      return; // Lead not found
    }
    
    // Create a copy of the full lead data with all its properties
    const movedLead = { ...allLeads[movedLeadIndex] };
    
    // Get leads in the source column
    const sourceLeads = allLeads.filter(lead => lead.status === source.droppableId);
    
    // If reordering in the same column
    if (source.droppableId === destination.droppableId) {
      // Remove from source position
      sourceLeads.splice(source.index, 1);
      
      // Insert at new position
      sourceLeads.splice(destination.index, 0, movedLead);
      
      // Update the leads array with the reordered leads
      const newLeads = allLeads.filter(lead => lead.status !== source.droppableId).concat(sourceLeads);
      
      // Update the cache immediately for responsiveness
      queryClient.setQueryData(["/api/leads"], newLeads);
      
      // No API endpoint for reordering yet, so just update the UI
    } 
    // If moving between columns
    else {
      // Remove lead from its original array (by ID to ensure correctness)
      const newLeads = allLeads.filter(lead => lead.id !== leadId);
      
      // Update the status of the moved lead
      const updatedLead = { ...movedLead, status: destination.droppableId };
      
      // Get leads in the destination column
      const destinationLeads = newLeads.filter(lead => lead.status === destination.droppableId);
      
      // Insert at specified position
      destinationLeads.splice(destination.index, 0, updatedLead);
      
      // Update the leads array with both modified columns
      const finalLeads = newLeads
        .filter(lead => lead.status !== destination.droppableId)
        .concat(destinationLeads);
      
      // Update the cache immediately for responsiveness
      queryClient.setQueryData(["/api/leads"], finalLeads);
      
      // Call API to update the lead status
      try {
        await updateLeadStatus(movedLead.id, destination.droppableId);
      } catch (error) {
        console.error("Error moving lead between columns:", error);
        // Revert the cache on error
        queryClient.invalidateQueries({ queryKey: ["/api/leads"] });
      }
    }
  };

  // Delete a lead
  const deleteLead = async (id: number): Promise<void> => {
    try {
      await deleteLeadMutation.mutateAsync(id);
    } catch (error) {
      console.error("Error deleting lead:", error);
      toast({
        title: "Error",
        description: "Failed to delete lead",
        variant: "destructive",
      });
      throw error;
    }
  };

  // Search leads
  const searchLeads = async (term: string): Promise<Lead[]> => {
    if (!term || term.trim() === '') {
      return data as Lead[];
    }
    
    try {
      const searchResults = await leadsApi.search(term);
      return searchResults;
    } catch (error) {
      console.error("Error searching leads:", error);
      toast({
        title: "Error",
        description: "Failed to search leads",
        variant: "destructive",
      });
      throw error;
    }
  };

  // Refresh leads
  const refreshLeads = () => {
    refetch();
    toast({
      title: "Refreshed",
      description: "Lead data has been refreshed",
    });
  };

  return (
    <LeadContext.Provider
      value={{
        leads: data as Lead[],
        isLoading,
        error: error as Error | null,
        createLead,
        updateLead,
        updateLeadStatus,
        reorderLeads,
        deleteLead,
        searchLeads,
        refreshLeads,
      }}
    >
      {children}
    </LeadContext.Provider>
  );
}

export function useLeads() {
  const context = useContext(LeadContext);
  if (context === undefined) {
    throw new Error("useLeads must be used within a LeadProvider");
  }
  return context;
}
