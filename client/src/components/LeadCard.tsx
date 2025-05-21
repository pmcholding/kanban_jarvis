import { Draggable } from "react-beautiful-dnd";
import { MessageSquare, User } from "lucide-react";
import { Lead, LeadStatus, LeadStatusType } from "@shared/schema";
import { formatDistanceToNow } from "date-fns";
import { useStages } from "@/contexts/StageContext";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

interface LeadCardProps {
  lead: Lead;
  index: number;
  onClick: (lead: Lead) => void;
}

const statusClasses = {
  [LeadStatus.NEW]: "border-status-new",
  [LeadStatus.CONTACTED]: "border-status-contacted",
  [LeadStatus.MEETING]: "border-status-meeting",
  [LeadStatus.LOST]: "border-status-lost",
};

export default function LeadCard({ lead, index, onClick }: LeadCardProps) {
  // Buscar os estágios para obter a cor do estágio atual
  const { stages } = useStages();
  
  const handleCardClick = () => {
    onClick(lead);
  };

  const handleChatClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.stopPropagation();
  };
  
  // Encontrar o estágio atual do lead para obter sua cor
  const currentStage = stages.find(stage => stage.id === lead.stage_id);

  // Calculate time difference
  const timeAgo = lead.created_at 
    ? formatDistanceToNow(new Date(lead.created_at), { addSuffix: true })
    : "";

  return (
    <Draggable draggableId={`lead-${lead.id}`} index={index}>
      {(provided, snapshot) => {
        return (
          <div
            ref={provided.innerRef}
            {...provided.draggableProps}
            {...provided.dragHandleProps}
            className={`bg-white rounded-md shadow-md p-4 mb-3 border-l-4 cursor-pointer
              transition duration-200 hover:shadow-xl hover:-translate-y-1
              ${!currentStage ? statusClasses[lead.status as LeadStatusType] || "border-gray-300" : ""}
              ${snapshot.isDragging ? "opacity-80 shadow-xl" : "opacity-100"}`}
            onClick={handleCardClick}
            style={{
              ...provided.draggableProps.style,
              borderLeftColor: currentStage?.color || undefined
            }}
          >
            <div className="flex justify-between">
              <div className="flex items-center">
                <Avatar className="h-8 w-8 mr-2 flex-shrink-0">
                  <AvatarImage src={`https://ui-avatars.com/api/?name=${encodeURIComponent(lead.nome)}&background=random`} alt={lead.nome} />
                  <AvatarFallback>
                    <User className="h-4 w-4" />
                  </AvatarFallback>
                </Avatar>
                
                {currentStage && (
                  <div 
                    className="w-3 h-3 rounded-full mr-2 flex-shrink-0" 
                    style={{ backgroundColor: currentStage.color }}
                    title={currentStage.name}
                  />
                )}
                <h4 className="font-medium text-gray-900">{lead.nome}</h4>
              </div>
              <div className="text-xs text-gray-500">{timeAgo}</div>
            </div>
            
            <div className="mt-2 text-sm text-gray-600">{lead.email}</div>
            <div className="text-sm text-gray-600">{lead.phone}</div>
            
            <div className="mt-2 flex justify-between items-center">
              {lead.chat_url && lead.chat_url.length > 0 ? (
                <a
                  href={lead.chat_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-primary hover:text-primary/80 flex items-center"
                  onClick={handleChatClick}
                >
                  <MessageSquare className="h-4 w-4 mr-1" />
                  Chat History
                </a>
              ) : (
                <span className="text-xs text-gray-400 flex items-center">
                  <MessageSquare className="h-4 w-4 mr-1" />
                  No chat available
                </span>
              )}
            </div>
          </div>
        );
      }}
    </Draggable>
  );
}