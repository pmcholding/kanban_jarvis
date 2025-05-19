import {
  createContext,
  useContext,
  ReactNode,
} from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { Stage, InsertStage, UpdateStage } from "@shared/schema";
import { useToast } from "@/hooks/use-toast";
import { useAccount } from "./AccountContext";

type StageContextType = {
  stages: Stage[];
  isLoading: boolean;
  error: Error | null;
  createStage: (stageData: InsertStage) => Promise<Stage>;
  updateStage: (id: number, stageData: UpdateStage) => Promise<Stage>;
  deleteStage: (id: number) => Promise<void>;
  reorderStages: (stageIds: number[]) => Promise<Stage[]>;
  refreshStages: () => void;
};

const StageContext = createContext<StageContextType | undefined>(undefined);

export function StageProvider({ children }: { children: ReactNode }) {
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
    queryKey: ["stages", currentAccountId],
    queryFn: async () => {
      const res = await apiRequest("GET", `/${currentAccountId}/api/stages`);
      return res.json();
    },
    enabled: !!accountId,
  });

  const createStageMutation = useMutation({
    mutationFn: async (stageData: InsertStage) => {
      const res = await apiRequest("POST", `/${currentAccountId}/api/stages`, stageData);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["stages", currentAccountId] });
    },
  });

  const updateStageMutation = useMutation({
    mutationFn: async ({ id, stageData }: { id: number; stageData: UpdateStage }) => {
      const res = await apiRequest("PATCH", `/${currentAccountId}/api/stages/${id}`, stageData);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["stages", currentAccountId] });
    },
  });

  const deleteStageMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/${currentAccountId}/api/stages/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["stages", currentAccountId] });
    },
  });

  const reorderStagesMutation = useMutation({
    mutationFn: async (stageIds: number[]) => {
      const res = await apiRequest("POST", `/${currentAccountId}/api/stages/reorder`, { stageIds });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["stages", currentAccountId] });
    },
  });

  const createStage = async (stageData: InsertStage): Promise<Stage> => {
    try {
      return await createStageMutation.mutateAsync(stageData);
    } catch (error) {
      console.error("Error creating stage:", error);
      toast({
        title: "Error",
        description: "Failed to create stage",
        variant: "destructive",
      });
      throw error;
    }
  };

  const updateStage = async (id: number, stageData: UpdateStage): Promise<Stage> => {
    try {
      return await updateStageMutation.mutateAsync({ id, stageData });
    } catch (error) {
      console.error("Error updating stage:", error);
      toast({
        title: "Error",
        description: "Failed to update stage",
        variant: "destructive",
      });
      throw error;
    }
  };

  const deleteStage = async (id: number): Promise<void> => {
    try {
      await deleteStageMutation.mutateAsync(id);
      toast({
        title: "Success",
        description: "Stage deleted successfully",
      });
    } catch (error) {
      console.error("Error deleting stage:", error);
      toast({
        title: "Error",
        description: "Failed to delete stage. Make sure there are no leads in this stage.",
        variant: "destructive",
      });
      throw error;
    }
  };

  const reorderStages = async (stageIds: number[]): Promise<Stage[]> => {
    try {
      queryClient.setQueryData(["stages", currentAccountId], (oldData: Stage[] = []) => {
        const newStages = [...oldData];
        
        const stageMap = new Map(newStages.map(stage => [stage.id, stage]));
        
        const reordered = stageIds
          .map(id => stageMap.get(id))
          .filter((stage): stage is Stage => stage !== undefined);
          
        reordered.forEach((stage, index) => {
          stage.order = index;
        });

        return reordered;
      });
      
      const result = await reorderStagesMutation.mutateAsync(stageIds);
      
      queryClient.invalidateQueries({ queryKey: ["stages", currentAccountId] });

      return result;
    } catch (error) {
      console.error("Error reordering stages:", error);
      queryClient.invalidateQueries({ queryKey: ["stages", currentAccountId] });
      throw error;
    }
  };

  const refreshStages = () => {
    queryClient.invalidateQueries({ queryKey: ["stages", currentAccountId] });
    toast({
      title: "Refreshed",
      description: "Stage data has been refreshed",
    });
  };

  return (
    <StageContext.Provider
      value={{
        stages: data,
        isLoading,
        error: error as Error | null,
        createStage,
        updateStage,
        deleteStage,
        reorderStages,
        refreshStages,
      }}
    >
      {children}
    </StageContext.Provider>
  );
}

export function useStages() {
  const context = useContext(StageContext);
  if (context === undefined) {
    throw new Error("useStages must be used within a StageProvider");
  }
  return context;
}