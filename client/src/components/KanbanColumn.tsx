import { Droppable } from "react-beautiful-dnd";
import { Lead } from "@shared/schema";
import LeadCard from "./LeadCard";
import { useEffect, useRef, useState } from "react";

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
  leads: unsortedLeads, // Renomeado para clarificar que estamos recebendo leads não ordenados
  color,
  onLeadClick 
}: KanbanColumnProps) {
  // Estado para preservar os leads ordenados dentro deste componente
  const [stableLeads, setStableLeads] = useState<Lead[]>([]);
  // Referência para o último conjunto de leads recebido
  const previousLeadsRef = useRef<Lead[]>([]);
  
  // Atualizar o estado local quando os leads mudam
  useEffect(() => {
    // Verificar se os leads realmente mudaram (comparação superficial por IDs)
    const prevIds = new Set(previousLeadsRef.current.map(lead => lead.id));
    const currentIds = new Set(unsortedLeads.map(lead => lead.id));
    
    // Se o número de leads mudou ou qualquer ID foi alterado, atualize
    const shouldUpdate = prevIds.size !== currentIds.size || 
      unsortedLeads.some(lead => !prevIds.has(lead.id)) ||
      previousLeadsRef.current.some(lead => !currentIds.has(lead.id));
    
    if (shouldUpdate) {
      // Ordenar leads por posição
      const sortedLeads = [...unsortedLeads].sort((a, b) => {
        const posA = a.position !== null && a.position !== undefined ? a.position : 0;
        const posB = b.position !== null && b.position !== undefined ? b.position : 0;
        return posA - posB;
      });
      
      setStableLeads(sortedLeads);
      previousLeadsRef.current = sortedLeads;
    }
  }, [unsortedLeads]);
  
  // Ordenar leads por posição antes de renderizar
  const leads = stableLeads.length > 0 ? stableLeads : [...unsortedLeads].sort((a, b) => {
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
      
      <Droppable droppableId={status}>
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
