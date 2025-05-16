
import { useState } from "react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Plus, X, Edit2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";

type Stage = {
  id: string;
  name: string;
  color: string;
};

export default function StagesManager() {
  const [stages, setStages] = useState<Stage[]>([
    { id: "new", name: "Novo Lead", color: "#22c55e" },
    { id: "contacted", name: "Contato Iniciado", color: "#3b82f6" },
    { id: "meeting", name: "Reunião Agendada", color: "#a855f7" },
    { id: "lost", name: "Lead Perdido", color: "#ef4444" },
  ]);
  
  const [isOpen, setIsOpen] = useState(false);
  const [editingStage, setEditingStage] = useState<Stage | null>(null);
  const [newStageName, setNewStageName] = useState("");
  const [newStageColor, setNewStageColor] = useState("#22c55e");
  
  const { toast } = useToast();

  const handleSaveStage = () => {
    if (!newStageName.trim()) {
      toast({
        title: "Erro",
        description: "Nome da etapa é obrigatório",
        variant: "destructive",
      });
      return;
    }

    if (editingStage) {
      setStages(stages.map(stage => 
        stage.id === editingStage.id 
          ? { ...stage, name: newStageName, color: newStageColor }
          : stage
      ));
    } else {
      const newStage: Stage = {
        id: Date.now().toString(),
        name: newStageName,
        color: newStageColor,
      };
      setStages([...stages, newStage]);
    }

    setIsOpen(false);
    setNewStageName("");
    setNewStageColor("#22c55e");
    setEditingStage(null);
  };

  const handleDeleteStage = (stageId: string) => {
    setStages(stages.filter(stage => stage.id !== stageId));
  };

  const handleEditStage = (stage: Stage) => {
    setEditingStage(stage);
    setNewStageName(stage.name);
    setNewStageColor(stage.color);
    setIsOpen(true);
  };

  return (
    <div className="p-4">
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-xl font-semibold">Gerenciar Etapas</h2>
        <Button onClick={() => setIsOpen(true)}>
          <Plus className="h-4 w-4 mr-2" />
          Nova Etapa
        </Button>
      </div>

      <div className="space-y-2">
        {stages.map((stage) => (
          <div
            key={stage.id}
            className="flex items-center justify-between p-3 bg-white rounded-lg shadow"
          >
            <div className="flex items-center gap-3">
              <div
                className="w-4 h-4 rounded-full"
                style={{ backgroundColor: stage.color }}
              />
              <span>{stage.name}</span>
            </div>
            <div className="flex gap-2">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => handleEditStage(stage)}
              >
                <Edit2 className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => handleDeleteStage(stage.id)}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          </div>
        ))}
      </div>

      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingStage ? "Editar Etapa" : "Nova Etapa"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <label>Nome da Etapa</label>
              <Input
                value={newStageName}
                onChange={(e) => setNewStageName(e.target.value)}
                placeholder="Digite o nome da etapa"
              />
            </div>
            <div className="space-y-2">
              <label>Cor</label>
              <Input
                type="color"
                value={newStageColor}
                onChange={(e) => setNewStageColor(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setIsOpen(false)}>
                Cancelar
              </Button>
              <Button onClick={handleSaveStage}>Salvar</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
