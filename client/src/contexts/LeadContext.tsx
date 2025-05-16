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
    
    // No changes were made
    if (source.droppableId === destination.droppableId && 
        source.index === destination.index) {
      return;
    }
    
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
      
      // Moving between columns - update both status and position
      if (source.droppableId !== destination.droppableId) {
        // 1. Remover o lead da coluna de origem
        const newLeads = allLeads.filter(lead => lead.id !== leadId);
        
        // 2. Identificar os leads na coluna de destino
        const destinationLeads = newLeads.filter(lead => 
          lead.status === destination.droppableId
        );
        
        // 3. Criar o lead atualizado com o novo status
        const updatedLead = { 
          ...movedLead, 
          status: destination.droppableId
        };
        
        // 4. Inserir o lead movido na posição exata onde foi solto
        destinationLeads.splice(destination.index, 0, updatedLead);
        
        // 5. Atualizar as posições de todos os leads na coluna de destino
        for (let i = 0; i < destinationLeads.length; i++) {
          destinationLeads[i].position = i;
        }
        
        // 6. Reconstruir a lista completa de leads
        const finalLeads = newLeads.filter(lead => 
          lead.status !== destination.droppableId
        ).concat(destinationLeads);
        
        // 7. Atualizar o cache imediatamente para responsividade
        queryClient.setQueryData(["/api/leads"], finalLeads);
        
        // 8. Persistir a mudança no servidor
        await updateLeadStatus(leadId, destination.droppableId, destination.index);
        
        console.log(`Successfully moved lead ${leadId} to ${destination.droppableId} at position ${destination.index}`);
      } 
      // Reordering within the same column - update position only
      else {
        // 1. Obter todos os leads da coluna
        const columnLeads = allLeads.filter(lead => 
          lead.status === source.droppableId
        );
        
        // 2. Remover o lead da sua posição atual
        columnLeads.splice(source.index, 1);
        
        // 3. Inserir o lead na nova posição exata
        columnLeads.splice(destination.index, 0, movedLead);
        
        // 4. Atualizar as posições de todos os leads na coluna
        for (let i = 0; i < columnLeads.length; i++) {
          columnLeads[i].position = i;
        }
        
        // 5. Reconstruir a lista completa de leads
        const newLeads = allLeads.filter(lead => 
          lead.status !== source.droppableId
        ).concat(columnLeads);
        
        // 6. Atualizar o cache imediatamente para responsividade
        queryClient.setQueryData(["/api/leads"], newLeads);
        
        // 7. Persistir a mudança no servidor
        await updateLeadMutation.mutateAsync({ 
          id: leadId, 
          leadData: { position: destination.index } 
        });
        
        console.log(`Successfully reordered lead ${leadId} to position ${destination.index}`);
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
