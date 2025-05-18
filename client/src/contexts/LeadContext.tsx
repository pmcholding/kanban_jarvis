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
import { useSession } from "./SessionContext";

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
  const { accountId } = useSession();

  // Fetch all leads - com suporte para ID de conta na URL
  const {
    data = [],
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ["/api/leads", accountId],
    queryFn: async () => {
      // Se tiver accountId, buscar apenas leads daquela conta
      const endpoint = accountId 
        ? `/api/leads?accountId=${accountId}` 
        : "/api/leads";
      
      const response = await fetch(endpoint);
      if (!response.ok) {
        throw new Error('Falha ao carregar leads');
      }
      return response.json();
    },
  });

  // Create lead mutation
  const createLeadMutation = useMutation({
    mutationFn: async (leadData: InsertLead) => {
      // Adicionar accountId se disponível
      const endpoint = accountId 
        ? `/api/leads?accountId=${accountId}` 
        : "/api/leads";
        
      const res = await apiRequest("POST", endpoint, leadData);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/leads", accountId] });
    },
  });

  // Update lead mutation
  const updateLeadMutation = useMutation({
    mutationFn: async ({ id, leadData }: { id: number; leadData: UpdateLead }) => {
      // Adicionar accountId se disponível
      const endpoint = accountId 
        ? `/api/leads/${id}?accountId=${accountId}` 
        : `/api/leads/${id}`;
        
      const res = await apiRequest("PATCH", endpoint, leadData);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/leads", accountId] });
      toast({
        title: "Lead atualizado com sucesso!",
        description: "As informações foram atualizadas.",
      });
    },
    onError: (error) => {
      toast({
        title: "Erro ao atualizar lead",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Delete lead mutation
  const deleteLeadMutation = useMutation({
    mutationFn: async (id: number) => {
      // Adicionar accountId se disponível
      const endpoint = accountId 
        ? `/api/leads/${id}?accountId=${accountId}` 
        : `/api/leads/${id}`;
      await apiRequest("DELETE", endpoint);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/leads", accountId] });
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
      // Obter os leads atuais com o accountId correto
      const currentLeads = queryClient.getQueryData<Lead[]>(["/api/leads", accountId]) || [];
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
        // PRIMEIRO: Atualizar os dados locais para interface responsiva
        
        // 1. Remover o lead da lista completa
        const newLeads = allLeads.filter(lead => lead.id !== leadId);
        
        // 2. Identificar todos os leads na coluna de destino
        const destinationLeads = newLeads.filter(lead => 
          lead.status === destination.droppableId
        );
        
        // 3. Criar o lead atualizado com seu novo status e posição exata
        const updatedLead = { 
          ...movedLead, 
          status: destination.droppableId,
          position: destination.index
        };
        
        // 4. Inserir o lead movido na posição exata onde foi solto
        destinationLeads.splice(destination.index, 0, updatedLead);
        
        // 5. Atualizar as posições dos outros leads após a nova posição
        // para abrir espaço para o novo lead
        for (let i = destination.index + 1; i < destinationLeads.length; i++) {
          destinationLeads[i].position = i;
        }
        
        // 6. Reconstruir a lista completa de leads
        const finalLeads = [
          ...newLeads.filter(lead => lead.status !== destination.droppableId),
          ...destinationLeads
        ];
        
        // 7. Atualizar o cache imediatamente para responsividade
        // Usando a chave correta com accountId
        queryClient.setQueryData(["/api/leads", accountId], finalLeads);
        
        // DEPOIS: Persistir as mudanças no servidor com o accountId
        // Construir o endpoint correto baseado no accountId
        const endpoint = accountId 
          ? `/api/leads/${leadId}?accountId=${accountId}` 
          : `/api/leads/${leadId}`;
          
        const updateResult = await apiRequest("PATCH", endpoint, { 
          status: destination.droppableId,
          position: destination.index 
        });
        
        // Atualizar novamente o cache com os dados do servidor para garantir consistência
        queryClient.invalidateQueries({ queryKey: ["/api/leads", accountId] });
        
        console.log(`Successfully moved lead ${leadId} to ${destination.droppableId} at position ${destination.index}`);
      } 
      // Reordering within the same column - update position only
      else {
        // PRIMEIRO: Atualizar os dados locais para interface responsiva
        
        // 1. Separar os leads da coluna atual
        const columnLeads = [...allLeads.filter(lead => 
          lead.status === source.droppableId
        )];
        
        // 2. Remover o lead da sua posição atual
        const [removedLead] = columnLeads.splice(source.index, 1);
        
        // 3. Inserir o lead na nova posição exata
        columnLeads.splice(destination.index, 0, {
          ...removedLead,
          position: destination.index
        });
        
        // 4. Atualizar as posições de todos os leads na coluna
        // para garantir que a ordem seja mantida
        columnLeads.forEach((lead, index) => {
          lead.position = index;
        });
        
        // 5. Reconstruir a lista completa de leads
        const newLeads = [
          ...allLeads.filter(lead => lead.status !== source.droppableId),
          ...columnLeads
        ];
        
        // 6. Atualizar o cache imediatamente para responsividade
        // Usando a chave correta com accountId
        queryClient.setQueryData(["/api/leads", accountId], newLeads);
        
        // DEPOIS: Persistir a mudança no servidor com o accountId correto
        const endpoint = accountId 
          ? `/api/leads/${leadId}?accountId=${accountId}` 
          : `/api/leads/${leadId}`;
          
        const updateResult = await apiRequest("PATCH", endpoint, { 
          position: destination.index 
        });
        
        // Atualizar novamente o cache com os dados do servidor para garantir consistência
        queryClient.invalidateQueries({ queryKey: ["/api/leads", accountId] });
        
        console.log(`Successfully reordered lead ${leadId} to position ${destination.index}`);
      }
    } catch (error) {
      console.error("Error reordering lead:", error);
      // Refresh data from the server in case of error
      queryClient.invalidateQueries({ queryKey: ["/api/leads", accountId] });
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
