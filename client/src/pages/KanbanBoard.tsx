import { useState } from "react";
import { DragDropContext } from "react-beautiful-dnd";
import { useLeads } from "@/contexts/LeadContext";
import { useStages } from "@/contexts/StageContext";
import Header from "@/components/Header";
import KanbanColumn from "@/components/KanbanColumn";
import NewLeadDialog from "@/components/NewLeadDialog";
import LeadDetailsDialog from "@/components/LeadDetailsDialog";
import { Lead } from "@shared/schema";

export default function KanbanBoard() {
  const { leads, isLoading: leadsLoading, reorderLeads, refreshLeads, searchLeads } = useLeads();
  const { stages, isLoading: stagesLoading } = useStages();
  const [showNewLeadDialog, setShowNewLeadDialog] = useState(false);
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [searchResults, setSearchResults] = useState<Lead[] | null>(null);

  const isLoading = leadsLoading || stagesLoading;

  // Group leads by status and sort by position (filtered by search results if available)
  const displayLeads = searchResults || leads;
  
  const leadsByStatus = isLoading 
    ? {}
    : displayLeads.reduce((acc, lead) => {
        if (!acc[lead.status]) {
          acc[lead.status] = [];
        }
        acc[lead.status].push(lead);
        return acc;
      }, {} as Record<string, Lead[]>);
  
  // Sort leads in each column by their position value
  if (!isLoading) {
    Object.keys(leadsByStatus).forEach(status => {
      leadsByStatus[status].sort((a, b) => {
        // Se position não estiver definido, use a ordem natural
        const posA = a.position !== null && a.position !== undefined ? a.position : 0;
        const posB = b.position !== null && b.position !== undefined ? b.position : 0;
        return posA - posB;
      });
    });
  }
  
  // Handle drag end event - need special handling when using search results
  const handleDragEnd = (result: any) => {
    if (!result.destination) return;
    
    // Store the current search state and input value
    const searchInput = document.querySelector('input[placeholder*="Pesquisar"]') as HTMLInputElement;
    const currentSearchTerm = searchInput?.value?.trim() || '';
    
    // Obter a ID do lead que está sendo arrastado
    const leadId = parseInt(result.draggableId.replace('lead-', ''), 10);
    
    // Aplicar uma atualização otimista no próprio componente para UI responsiva
    if (result.source.droppableId !== result.destination.droppableId) {
      // Mover entre colunas
      const newLeads = [...leads];
      const leadIndex = newLeads.findIndex(lead => lead.id === leadId);
      
      if (leadIndex !== -1) {
        // Atualizar o lead com o novo status e posição
        newLeads[leadIndex] = {
          ...newLeads[leadIndex],
          status: result.destination.droppableId,
          position: result.destination.index
        };
      }
    }
    
    // Execute the drag operation
    reorderLeads(result)
      .then(() => {
        // Após o sucesso da operação, restaure a pesquisa se necessário
        if (currentSearchTerm) {
          // Aguardar um curto período para garantir que os dados do servidor estejam atualizados
          setTimeout(async () => {
            // Recarregar todos os leads do servidor
            await refreshLeads();
            
            // Re-executar a pesquisa com o mesmo termo
            const freshResults = await searchLeads(currentSearchTerm);
            setSearchResults(freshResults);
          }, 300);
        }
      })
      .catch(err => {
        console.error("Error during drag operation:", err);
        // Em caso de erro, force um refresh para garantir consistência
        refreshLeads();
        
        // Restaurar resultados da pesquisa original se houver
        if (currentSearchTerm) {
          setTimeout(() => {
            searchLeads(currentSearchTerm).then(results => {
              setSearchResults(results);
            });
          }, 300);
        }
      });
  };

  // Handler for adding a new lead
  const handleAddLead = () => {
    setShowNewLeadDialog(true);
  };

  // Handler for viewing lead details
  const handleViewLead = (lead: Lead) => {
    setSelectedLead(lead);
    // Removida a limpeza automática da pesquisa ao visualizar detalhes
  };
  
  // Handler for search results
  const handleSearch = (results: Lead[] | null) => {
    setSearchResults(results);
    // Removido o temporizador automático para limpar resultados
    // Agora o usuário controla quando limpar a pesquisa
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex flex-col bg-gray-100">
        <Header onAddLead={handleAddLead} />
        <div className="flex justify-center items-center flex-grow">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-gray-900"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-gray-100">
      <Header 
        onAddLead={handleAddLead} 
        onSearch={handleSearch}
      />
      
      <DragDropContext onDragEnd={handleDragEnd}>
        <main className="pt-6 flex-grow overflow-hidden">
          {searchResults && searchResults.length > 0 && (
            <div className="mx-4 mb-2 p-2 bg-blue-50 rounded-md flex items-center justify-between">
              <span className="text-sm text-blue-700">
                Showing {searchResults.length} search {searchResults.length === 1 ? 'result' : 'results'}
              </span>
              <button 
                onClick={() => setSearchResults(null)}
                className="text-sm bg-blue-600 text-white px-3 py-1 rounded-md hover:bg-blue-700 transition-colors"
              >
                Show All Leads
              </button>
            </div>
          )}
          <div className="flex space-x-4 overflow-x-auto pb-6 px-4 pt-2 min-h-[calc(100vh-80px)]">
            {stages.sort((a, b) => a.order - b.order).map(stage => (
              <KanbanColumn 
                key={stage.id}
                title={stage.name} 
                status={stage.name}
                leads={leadsByStatus[stage.name] || []} 
                color="bg-blue-500"
                onLeadClick={handleViewLead}
              />
            ))}
          </div>
        </main>
      </DragDropContext>

      {/* Dialogs */}
      <NewLeadDialog 
        open={showNewLeadDialog} 
        onOpenChange={setShowNewLeadDialog} 
      />
      
      {selectedLead && (
        <LeadDetailsDialog 
          lead={selectedLead} 
          open={!!selectedLead} 
          onOpenChange={(open) => !open && setSelectedLead(null)} 
        />
      )}
    </div>
  );
}
