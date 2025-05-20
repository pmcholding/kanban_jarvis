import { useState } from "react";
import { DragDropContext } from "react-beautiful-dnd";
import { useLeads } from "@/contexts/LeadContext";
import { useStages } from "@/contexts/StageContext";
import { useAccount } from "@/contexts/AccountContext";
import Header from "@/components/Header";
import KanbanColumn from "@/components/KanbanColumn";
import NewLeadDialog from "@/components/NewLeadDialog";
import LeadDetailsDialog from "@/components/LeadDetailsDialog";
import { Lead } from "@shared/schema";
import { useRoute } from "wouter";

export default function KanbanBoard() {
  const { leads, isLoading: leadsLoading, reorderLeads, refreshLeads, searchLeads } = useLeads();
  const { stages, isLoading: stagesLoading } = useStages();
  const { accountId } = useAccount();
  const [_, params] = useRoute('/:accountId/kanban');
  const currentAccountId = params?.accountId || accountId || "1";
  
  const [showNewLeadDialog, setShowNewLeadDialog] = useState(false);
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [searchResults, setSearchResults] = useState<Lead[] | null>(null);

  const isLoading = leadsLoading || stagesLoading;

  // Group leads by stage_id and sort by position (filtered by search results if available)
  const displayLeads = searchResults || leads;
  
  // Filtra os leads pela conta atual
  const accountLeads = displayLeads.filter(lead => lead.account_id === currentAccountId);
  
  // Agrupa os leads por stage_id
  const leadsByStageId = isLoading 
    ? {}
    : accountLeads.reduce((acc, lead) => {
        // Use stage_id como chave ou fallback para status como compatibilidade
        const key = lead.stage_id ? lead.stage_id.toString() : lead.status;
        
        if (!acc[key]) {
          acc[key] = [];
        }
        acc[key].push(lead);
        return acc;
      }, {} as Record<string, Lead[]>);
  
  // Sort leads in each column by their position value
  if (!isLoading) {
    Object.keys(leadsByStageId).forEach(stageKey => {
      leadsByStageId[stageKey].sort((a, b) => {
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
    
    // Important: Temporarily clear search results for the drag operation
    // This allows the system to properly manage the full list of leads
    setSearchResults(null);
    
    // Execute the drag operation
    reorderLeads(result)
      .then(() => {
        // After a successful drag operation, check if we need to restore search results
        if (currentSearchTerm) {
          // Add a small delay to ensure server-side data is updated
          setTimeout(async () => {
            // First force a refresh of all leads from the server
            await refreshLeads();
            
            // Then re-run the search with the same term
            const freshResults = await searchLeads(currentSearchTerm);
            setSearchResults(freshResults);
          }, 500);
        }
      })
      .catch(err => {
        console.error("Error during drag operation:", err);
        // On error, restore original search if there was one
        if (currentSearchTerm) {
          searchLeads(currentSearchTerm).then(results => {
            setSearchResults(results);
          });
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
        <Header onAddLead={handleAddLead} accountId={currentAccountId} />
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
        accountId={currentAccountId}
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
                stageId={stage.id}
                leads={leadsByStageId[stage.id.toString()] || []} 
                color={stage.color || "bg-blue-500"}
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
