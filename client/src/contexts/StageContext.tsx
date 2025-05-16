import {
  createContext,
  useContext,
  ReactNode,
} from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { Stage, InsertStage, UpdateStage } from "@shared/schema";
import { useToast } from "@/hooks/use-toast";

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

  // Fetch all stages
  const {
    data = [],
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ["/api/stages"],
  });

  // Create stage mutation
  const createStageMutation = useMutation({
    mutationFn: async (stageData: InsertStage) => {
      const res = await apiRequest("POST", "/api/stages", stageData);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/stages"] });
    },
  });

  // Update stage mutation
  const updateStageMutation = useMutation({
    mutationFn: async ({ id, stageData }: { id: number; stageData: UpdateStage }) => {
      const res = await apiRequest("PATCH", `/api/stages/${id}`, stageData);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/stages"] });
    },
  });

  // Delete stage mutation
  const deleteStageMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/stages/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/stages"] });
    },
  });

  // Reorder stages mutation
  const reorderStagesMutation = useMutation({
    mutationFn: async (stageIds: number[]) => {
      const res = await apiRequest("POST", "/api/stages/reorder", { stageIds });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/stages"] });
    },
  });

  // Create a new stage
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

  // Update an existing stage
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

  // Delete a stage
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

  // Reorder stages
  const reorderStages = async (stageIds: number[]): Promise<Stage[]> => {
    try {
      return await reorderStagesMutation.mutateAsync(stageIds);
    } catch (error) {
      console.error("Error reordering stages:", error);
      toast({
        title: "Error",
        description: "Failed to reorder stages",
        variant: "destructive",
      });
      throw error;
    }
  };

  // Refresh stages
  const refreshStages = () => {
    refetch();
    toast({
      title: "Refreshed",
      description: "Stage data has been refreshed",
    });
  };

  return (
    <StageContext.Provider
      value={{
        stages: data as Stage[],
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