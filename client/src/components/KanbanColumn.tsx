import { Droppable } from "react-beautiful-dnd";
import { Lead } from "@shared/schema";
import LeadCard from "./LeadCard";

interface KanbanColumnProps {
  title: string;
  status: string; // Mantido para compatibilidade com o ID do Droppable
  stageId?: number; // ID do estágio para uso nas operações de drag-n-drop
  leads: Lead[];
  color: string;
  onLeadClick: (lead: Lead) => void;
}

export default function KanbanColumn({ 
  title, 
  status, 
  stageId,
  leads: unsortedLeads, // Renomeado para clarificar que estamos recebendo leads não ordenados
  color,
  onLeadClick 
}: KanbanColumnProps) {
  
  // Ordenar leads por posição antes de renderizar
  const leads = [...unsortedLeads].sort((a, b) => {
    const posA = a.position !== null && a.position !== undefined ? a.position : 0;
    const posB = b.position !== null && b.position !== undefined ? b.position : 0;
    return posA - posB;
  });
  
  return (
    <div className="bg-gray-50 rounded-lg shadow-md flex-shrink-0 w-[310px] flex flex-col transition-colors duration-200">
      <div className="p-3 border-b border-gray-200 bg-gray-50 rounded-t-lg flex justify-between items-center">
        <h3 className="font-medium text-gray-900 flex items-center">
          <span className={`w-3 h-3 ${color} rounded-full mr-2`}></span>
          {title}
          <span className="ml-2 text-sm text-gray-500 font-normal">
            {leads.length}
          </span>
        </h3>
      </div>
      
      <Droppable droppableId={stageId ? stageId.toString() : status}>
        {(provided, snapshot) => (
          <div 
            ref={provided.innerRef}
            {...provided.droppableProps}
            className={`p-3 flex-grow h-[calc(100vh-220px)] overflow-y-auto custom-scrollbar ${
              snapshot.isDraggingOver ? "bg-blue-50" : ""
            }`}
            style={{
              scrollbarWidth: 'thin',
              scrollbarColor: '#cbd5e1 #f1f5f9'
            }}
          >
            {leads.length === 0 && !snapshot.isDraggingOver && (
              <div className="text-gray-400 text-sm text-center mt-10">
                No leads in this column
              </div>
            )}
            
            {leads.map((lead, index) => (
              <LeadCard 
                key={lead.id} 
                lead={lead} 
                index={index}
                onClick={onLeadClick} 
              />
            ))}
            {provided.placeholder}
          </div>
        )}
      </Droppable>
    </div>
  );
}
