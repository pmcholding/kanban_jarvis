import { useState } from "react";
import { useLeads } from "@/contexts/LeadContext";
import Header from "@/components/Header";
import KanbanColumn from "@/components/KanbanColumn";
import NewLeadDialog from "@/components/NewLeadDialog";
import LeadDetailsDialog from "@/components/LeadDetailsDialog";
import { Lead, LeadStatus } from "@shared/schema";

export default function KanbanBoard() {
  const { leads, isLoading } = useLeads();
  const [showNewLeadDialog, setShowNewLeadDialog] = useState(false);
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);

  // Group leads by status
  const leadsByStatus = isLoading 
    ? {
        [LeadStatus.NEW]: [],
        [LeadStatus.CONTACTED]: [],
        [LeadStatus.MEETING]: [],
        [LeadStatus.LOST]: []
      }
    : leads.reduce((acc, lead) => {
        if (!acc[lead.status]) {
          acc[lead.status] = [];
        }
        acc[lead.status].push(lead);
        return acc;
      }, {
        [LeadStatus.NEW]: [],
        [LeadStatus.CONTACTED]: [],
        [LeadStatus.MEETING]: [],
        [LeadStatus.LOST]: []
      } as Record<string, Lead[]>);

  // Handler for adding a new lead
  const handleAddLead = () => {
    setShowNewLeadDialog(true);
  };

  // Handler for viewing lead details
  const handleViewLead = (lead: Lead) => {
    setSelectedLead(lead);
  };

  return (
    <div className="min-h-screen flex flex-col bg-gray-100">
      <Header onAddLead={handleAddLead} />
      
      <main className="pt-6 flex-grow overflow-hidden">
        <div className="flex space-x-4 overflow-x-auto pb-6 px-4 pt-2 min-h-[calc(100vh-80px)]">
          <KanbanColumn 
            title="New Lead" 
            status={LeadStatus.NEW}
            leads={leadsByStatus[LeadStatus.NEW]} 
            color="bg-status-new"
            onLeadClick={handleViewLead}
          />
          
          <KanbanColumn 
            title="Contact Initiated" 
            status={LeadStatus.CONTACTED}
            leads={leadsByStatus[LeadStatus.CONTACTED]} 
            color="bg-status-contacted"
            onLeadClick={handleViewLead}
          />
          
          <KanbanColumn 
            title="Meeting Scheduled" 
            status={LeadStatus.MEETING}
            leads={leadsByStatus[LeadStatus.MEETING]} 
            color="bg-status-meeting"
            onLeadClick={handleViewLead}
          />
          
          <KanbanColumn 
            title="Lost Lead" 
            status={LeadStatus.LOST}
            leads={leadsByStatus[LeadStatus.LOST]} 
            color="bg-status-lost"
            onLeadClick={handleViewLead}
          />
        </div>
      </main>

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
