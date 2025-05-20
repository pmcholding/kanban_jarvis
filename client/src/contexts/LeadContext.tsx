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
import { useAccount } from "./AccountContext";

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
  const { accountId } = useAccount();

  const currentAccountId = accountId || "1";

  const {
    data = [],
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ["leads", currentAccountId],
    queryFn: async () => {
      const res = await apiRequest("GET", `/${currentAccountId}/api/leads`);
      return res.json();
    },
    enabled: !!accountId,
  });

  const createLeadMutation = useMutation({
    mutationFn: async (leadData: InsertLead) => {
      const res = await apiRequest("POST", `/${currentAccountId}/api/leads`, leadData);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["leads", currentAccountId] });
    },
  });

  const updateLeadMutation = useMutation({
    mutationFn: async ({ id, leadData }: { id: number; leadData: UpdateLead }) => {
      const res = await apiRequest("PATCH", `/${currentAccountId}/api/leads/${id}`, leadData);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["leads", currentAccountId] });
    },
  });

  const deleteLeadMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/${currentAccountId}/api/leads/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["leads", currentAccountId] });
    },
  });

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

  const updateLeadStatus = async (id: number, status: string, position?: number): Promise<Lead> => {
    try {
      // Mantenha compatibilidade: status pode ser um stage_id ou um nome de status
      const isNumeric = !isNaN(Number(status));
      
      // Se for numérico, consideramos como stage_id
      const updateData: any = isNumeric 
        ? { stage_id: Number(status) } 
        : { status }; // Se não, mantém compatibilidade com o status

      if (position !== undefined) {
        updateData.position = position;
      }
      
      queryClient.setQueryData(["leads", currentAccountId], (oldData: Lead[] = []) => {
        return oldData.map(lead => 
          lead.id === id ? { ...lead, ...updateData } : lead
        );
      });
      
      const result = await updateLeadMutation.mutateAsync({ id, leadData: updateData });

      queryClient.invalidateQueries({ queryKey: ["leads", currentAccountId] });

      return result;
    } catch (error) {
      console.error("Error updating lead status:", error);
      toast({
        title: "Error",
        description: "Failed to update lead status",
        variant: "destructive",
      });
      queryClient.invalidateQueries({ queryKey: ["leads", currentAccountId] });
      throw error;
    }
  };
  
  const reorderLeads = async (result: any): Promise<void> => {
    const { source, destination, draggableId } = result;
    
    if (!destination) return;
    
    if (source.droppableId === destination.droppableId && 
        source.index === destination.index) {
      return;
    }
    
    const leadId = parseInt(draggableId.replace('lead-', ''), 10);
    
    try {
      const currentLeads = queryClient.getQueryData<Lead[]>(["leads", currentAccountId]) || [];
      const allLeads = [...currentLeads];
      
      const movedLeadIndex = allLeads.findIndex(lead => lead.id === leadId);
      if (movedLeadIndex === -1) {
        console.error("Could not find lead with ID:", leadId);
        return;
      }
      
      const movedLead = { ...allLeads[movedLeadIndex] };
      
      if (source.droppableId !== destination.droppableId) {
        const newLeads = allLeads.filter(lead => lead.id !== leadId);
        
        // O droppableId agora pode ser um ID de estágio numérico (convertido para string)
        const isNumericDestination = !isNaN(Number(destination.droppableId));
        
        // Filtra leads pelo estágio correto (usando stage_id se o ID for numérico, ou status para compatibilidade)
        const destinationLeads = newLeads.filter(lead => 
          isNumericDestination 
            ? lead.stage_id === Number(destination.droppableId)
            : lead.status === destination.droppableId
        );
        
        // Atualiza o lead movido (usando stage_id ou status dependendo do tipo de ID)
        const updatedLead = { 
          ...movedLead,
          position: destination.index,
          ...(isNumericDestination 
            ? { stage_id: Number(destination.droppableId) } 
            : { status: destination.droppableId })
        };
        
        destinationLeads.splice(destination.index, 0, updatedLead);
        
        for (let i = destination.index + 1; i < destinationLeads.length; i++) {
          destinationLeads[i].position = i;
        }
        
        // Atualiza a lista final de leads
        const finalLeads = [
          ...newLeads.filter(lead => isNumericDestination 
            ? lead.stage_id !== Number(destination.droppableId)
            : lead.status !== destination.droppableId),
          ...destinationLeads
        ];
        
        queryClient.setQueryData(["leads", currentAccountId], finalLeads);
        
        // Prepara os dados para atualização na API
        const updateData = isNumericDestination
          ? { 
              stage_id: Number(destination.droppableId),
              position: destination.index 
            }
          : { 
              status: destination.droppableId,
              position: destination.index 
            };
            
        const updateResult = await updateLeadMutation.mutateAsync({ 
          id: leadId, 
          leadData: updateData
        });
        
        console.log(`Successfully moved lead ${leadId} to ${destination.droppableId} at position ${destination.index}`, updateResult);
      } 
      else {
        // O droppableId agora pode ser um ID de estágio numérico
        const isNumericSource = !isNaN(Number(source.droppableId));
        
        // Filtra leads pelo estágio correto (usando stage_id ou status)
        const columnLeads = [...allLeads.filter(lead => 
          isNumericSource
            ? lead.stage_id === Number(source.droppableId)
            : lead.status === source.droppableId
        )];
        
        const [removedLead] = columnLeads.splice(source.index, 1);
        
        columnLeads.splice(destination.index, 0, {
          ...removedLead,
          position: destination.index
        });
        
        columnLeads.forEach((lead, index) => {
          lead.position = index;
        });
        
        const newLeads = [
          ...allLeads.filter(lead => 
            isNumericSource
              ? lead.stage_id !== Number(source.droppableId)
              : lead.status !== source.droppableId
          ),
          ...columnLeads
        ];
        
        queryClient.setQueryData(["leads", currentAccountId], newLeads);
        
        const updateResult = await updateLeadMutation.mutateAsync({ 
          id: leadId, 
          leadData: { position: destination.index } 
        });
        
        console.log(`Successfully reordered lead ${leadId} within ${source.droppableId} to position ${destination.index}`, updateResult);
      }

      queryClient.invalidateQueries({ queryKey: ["leads", currentAccountId] });
    } catch (error) {
      console.error("Error reordering leads:", error);
      toast({
        title: "Error",
        description: "Failed to reorder leads",
        variant: "destructive",
      });
      queryClient.invalidateQueries({ queryKey: ["leads", currentAccountId] });
      throw error;
    }
  };

  const deleteLead = async (id: number): Promise<void> => {
    try {
      await deleteLeadMutation.mutateAsync(id);
      toast({
        title: "Success",
        description: "Lead deleted successfully",
      });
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

  const searchLeads = async (term: string): Promise<Lead[]> => {
    if (!term) {
      return queryClient.getQueryData<Lead[]>(["leads", currentAccountId]) || [];
    }
    
    try {
      const res = await apiRequest("GET", `/${currentAccountId}/api/leads/search/${encodeURIComponent(term)}`);
      if (!res.ok) {
        throw new Error(`HTTP error! status: ${res.status}`);
      }
      const results = await res.json();
      return results.filter((lead: Lead) => lead.account_id === currentAccountId);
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

  const refreshLeads = () => {
    queryClient.invalidateQueries({ queryKey: ["leads", currentAccountId] });
  };

  return (
    <LeadContext.Provider
      value={{
        leads: data,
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
