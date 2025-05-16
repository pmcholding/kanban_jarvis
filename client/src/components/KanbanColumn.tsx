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

  const [{ isOver, canDrop }, drop] = useDrop(() => ({
    accept: "lead",
    drop: (item: { id: number }) => {
      // Update the lead status when dropped in a new column
      updateLeadStatus(item.id, status);
      return { success: true };
    },
    collect: (monitor) => ({
      isOver: !!monitor.isOver(),
      canDrop: !!monitor.canDrop(),
    }),
  }));

  return (
    <div 
      ref={drop}
      className={`bg-gray-50 rounded-lg shadow-md flex-shrink-0 w-[310px] flex flex-col 
        transition-all duration-200 ease-out 
        ${isOver ? "bg-gray-100 scale-[1.02] shadow-lg ring-2 ring-primary/20" : ""}
        ${canDrop ? "hover:ring-1 hover:ring-primary/10 hover:shadow-md" : ""}`}
    >
      <div className={`p-3 border-b border-gray-200 rounded-t-lg flex justify-between items-center 
        transition-colors duration-200 ${isOver ? "bg-gray-100" : "bg-gray-50"}`}>
        <h3 className="font-medium text-gray-900 flex items-center">
          <span className={`w-3 h-3 ${color} rounded-full mr-2 ${isOver ? "animate-pulse" : ""}`}></span>
          {title}
          <span className="ml-2 text-sm text-gray-500 font-normal">
            {leads.length}
          </span>
        </h3>
      </div>
      
      <div className={`p-3 min-h-[200px] flex-grow overflow-y-auto 
        transition-all duration-200 ease-in-out
        ${isOver ? "bg-gray-100/70" : ""}`}>
        {leads.length === 0 && (
          <div className={`text-gray-400 text-sm text-center mt-10
            transition-opacity duration-200 ${isOver ? "opacity-50" : "opacity-100"}`}>
            {isOver ? "Drop lead here" : "No leads in this column"}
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
