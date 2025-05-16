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

  // Update the status and position of a lead (for drag and drop)
  const updateLeadStatus = async (id: number, status: string, position?: number): Promise<Lead> => {
    try {
      // Construct the update data depending on whether position is provided
      const updateData: any = { status };
      if (position !== undefined) {
        updateData.position = position;
      }
      
      // Optimistic update for more responsive UI
      queryClient.setQueryData(["/api/leads"], (oldData: Lead[] = []) => {
        return oldData.map(lead => 
          lead.id === id ? { ...lead, ...updateData } : lead
        );
      });
      
      // Send the update to the server
      return await updateLeadMutation.mutateAsync({ id, leadData: updateData });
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
    
    // Extract the lead ID from the draggableId
    const leadId = parseInt(draggableId.replace('lead-', ''), 10);
    
    try {
      // Get all leads data
      const currentLeads = queryClient.getQueryData<Lead[]>(["/api/leads"]) || [];
      const allLeads = [...currentLeads];
      
      // Find the lead being moved
      const movedLeadIndex = allLeads.findIndex(lead => lead.id === leadId);
      if (movedLeadIndex === -1) {
        console.error("Could not find lead with ID:", leadId);
        return; // Lead not found
      }
      
      // Get the lead being moved
      const movedLead = { ...allLeads[movedLeadIndex] };
      
      // Calculate the new numerical position value to store in the database
      // Use the destination index as the position
      const position = destination.index;
      
      // Moving between columns - update both status and position
      if (source.droppableId !== destination.droppableId) {
        // Update status and position on the server
        await updateLeadStatus(leadId, destination.droppableId, position);
        
        // Apply optimistic update to the UI
        const updatedLead = { 
          ...movedLead, 
          status: destination.droppableId, 
          position: position 
        };
        
        // Remove the moved lead from the current array
        const newLeads = allLeads.filter(lead => lead.id !== leadId);
        
        // Add the lead to its new position
        newLeads.push(updatedLead);
        
        // Update the cache
        queryClient.setQueryData(["/api/leads"], newLeads);
        
        console.log(`Successfully moved lead ${leadId} to ${destination.droppableId} at position ${position}`);
      } 
      // Reordering within the same column - update position only
      else {
        // Update position on the server
        await updateLeadMutation.mutateAsync({ 
          id: leadId, 
          leadData: { position: position } 
        });
        
        // Update position in our local data
        const updatedLead = { ...movedLead, position: position };
        
        // Get leads in the source column
        const columnLeads = allLeads.filter(lead => lead.status === source.droppableId);
        
        // Remove from source position
        columnLeads.splice(source.index, 1);
        
        // Insert at new position
        columnLeads.splice(destination.index, 0, updatedLead);
        
        // Update the leads array with the reordered leads
        const newLeads = allLeads.filter(lead => lead.status !== source.droppableId).concat(columnLeads);
        
        // Update the cache immediately for responsiveness
        queryClient.setQueryData(["/api/leads"], newLeads);
        
        console.log(`Successfully reordered lead ${leadId} to position ${position}`);
      }
    } catch (error) {
      console.error("Error reordering lead:", error);
      // Refresh data from the server in case of error
      queryClient.invalidateQueries({ queryKey: ["/api/leads"] });
      throw error; // Rethrow to let calling code know there was an error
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
