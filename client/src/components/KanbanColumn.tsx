import { useDrop } from "react-dnd";
import { useLeads } from "@/contexts/LeadContext";
import { Lead } from "@shared/schema";
import LeadCard from "./LeadCard";

interface KanbanColumnProps {
  title: string;
  status: string;
  leads: Lead[];
  color: string;
  onLeadClick: (lead: Lead) => void;
}

export default function KanbanColumn({ 
  title, 
  status, 
  leads, 
  color,
  onLeadClick 
}: KanbanColumnProps) {
  const { updateLeadStatus } = useLeads();

  const [{ isOver }, drop] = useDrop(() => ({
    accept: "lead",
    drop: (item: { id: number }) => {
      // Update the lead status when dropped in a new column
      updateLeadStatus(item.id, status);
    },
    collect: (monitor) => ({
      isOver: !!monitor.isOver(),
    }),
  }));

  return (
    <div 
      ref={drop}
      className={`bg-gray-50 rounded-lg shadow-md flex-shrink-0 w-[310px] flex flex-col transition-colors duration-200 ${
        isOver ? "bg-gray-100" : ""
      }`}
    >
      <div className="p-3 border-b border-gray-200 bg-gray-50 rounded-t-lg flex justify-between items-center">
        <h3 className="font-medium text-gray-900 flex items-center">
          <span className={`w-3 h-3 ${color} rounded-full mr-2`}></span>
          {title}
          <span className="ml-2 text-sm text-gray-500 font-normal">
            {leads.length}
          </span>
        </h3>
      </div>
      
      <div className="p-3 min-h-[200px] flex-grow overflow-y-auto">
        {leads.length === 0 && (
          <div className="text-gray-400 text-sm text-center mt-10">
            No leads in this column
          </div>
        )}
        
        {leads.map((lead) => (
          <LeadCard 
            key={lead.id} 
            lead={lead} 
            onClick={onLeadClick} 
          />
        ))}
      </div>
    </div>
  );
}
