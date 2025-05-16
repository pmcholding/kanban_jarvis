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
  const { leads, isLoading: leadsLoading, reorderLeads } = useLeads();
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
  
  // Handle drag end event
  const handleDragEnd = (result: any) => {
    // Pass the result to the reorderLeads function in the context
    if (result.destination) {
      reorderLeads(result);
    }
  };

  // Handler for adding a new lead
  const handleAddLead = () => {
    setShowNewLeadDialog(true);
  };

  // Handler for viewing lead details
  const handleViewLead = (lead: Lead) => {
    setSelectedLead(lead);
  };
  
  // Handler for search results
  const handleSearch = (results: Lead[] | null) => {
    setSearchResults(results);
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
                Showing {searchResults.length} search results
              </span>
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
