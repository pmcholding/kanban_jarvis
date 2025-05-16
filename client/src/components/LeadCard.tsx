import { Draggable } from "react-beautiful-dnd";
import { MessageSquare } from "lucide-react";
import { Lead, LeadStatus, LeadStatusType } from "@shared/schema";
import { formatDistanceToNow } from "date-fns";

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
  const handleCardClick = () => {
    onClick(lead);
  };

  const handleChatClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.stopPropagation();
  };

  // Calculate time difference
  const timeAgo = lead.created_at 
    ? formatDistanceToNow(new Date(lead.created_at), { addSuffix: true })
    : "";

  return (
    <Draggable draggableId={lead.id.toString()} index={index}>
      {(provided, snapshot) => {
        return (
          <div
            ref={provided.innerRef}
            {...provided.draggableProps}
            {...provided.dragHandleProps}
            className={`bg-white rounded-md shadow p-4 mb-3 border-l-4 cursor-pointer
              transition duration-200 hover:shadow-md hover:-translate-y-1
              ${statusClasses[lead.status as LeadStatusType] || "border-gray-300"}
              ${snapshot.isDragging ? "opacity-80 shadow-lg" : "opacity-100"}`}
            onClick={handleCardClick}
            style={provided.draggableProps.style}
          >
            <div className="flex justify-between">
              <h4 className="font-medium text-gray-900">{lead.nome}</h4>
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
}
