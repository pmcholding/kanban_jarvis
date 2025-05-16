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

  // Group leads by status (filtered by search results if available)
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
  
  // Handle drag end event - need special handling when using search results
  const handleDragEnd = (result: any) => {
    if (!result.destination) return;
    
    // Pass the result to the reorderLeads function in the context
    reorderLeads(result)
      .then(() => {
        // After a successful drag operation with search results, we need to 
        // refresh the search results to reflect the changes
        if (searchResults && searchResults.length > 0) {
          // Refresh the full list first
          refreshLeads();
          
          // Use a small delay to ensure we get fresh data
          setTimeout(() => {
            // Re-apply the same search to update positions
            const searchInput = document.querySelector('input[placeholder*="Pesquisar"]') as HTMLInputElement;
            if (searchInput && searchInput.value.trim()) {
              searchLeads(searchInput.value.trim())
                .then(newResults => {
                  setSearchResults(newResults);
                });
            }
          }, 300);
        }
      })
      .catch(err => {
        console.error("Error during drag operation:", err);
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
          {searchResults && (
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
