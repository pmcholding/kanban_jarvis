import { useState } from "react";
import { useLeads } from "@/contexts/LeadContext";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Search, RefreshCw, Plus, User, Settings } from "lucide-react";
import { Link } from "wouter";
import { 
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from "@/components/ui/dropdown-menu";

interface HeaderProps {
  onAddLead: () => void;
}

export default function Header({ onAddLead }: HeaderProps) {
  const { refreshLeads } = useLeads();
  const [searchTerm, setSearchTerm] = useState("");

  const handleSearch = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchTerm(e.target.value);
    // Implement search functionality here
  };

  const handleRefresh = () => {
    refreshLeads();
  };

  return (
    <header className="bg-white shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex justify-between items-center h-16">
        <div className="flex items-center">
          <h1 className="text-2xl font-semibold text-gray-800">Lead Kanban Board</h1>
          <span className="ml-2 text-gray-500 text-sm font-medium rounded-full bg-gray-100 px-2.5 py-0.5">
            Chatwoot Integration
          </span>
        </div>

        <div className="flex items-center space-x-4">
          <div className="relative">
            <Input
              type="text"
              placeholder="Search leads..."
              className="pl-10 pr-4 py-2"
              value={searchTerm}
              onChange={handleSearch}
            />
            <Search className="h-5 w-5 absolute left-3 top-2.5 text-gray-400" />
          </div>

          <Button
            variant="outline"
            size="sm"
            className="text-gray-700"
            onClick={handleRefresh}
          >
            <RefreshCw className="h-4 w-4 mr-1" />
            Refresh
          </Button>

          <Button size="sm" onClick={onAddLead}>
            <Plus className="h-4 w-4 mr-1" />
            Add Lead
          </Button>
          
          <Link href="/stages">
            <Button variant="outline" size="sm" className="text-gray-700">
              <Settings className="h-4 w-4 mr-1" />
              Manage Stages
            </Button>
          </Link>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button 
                className="h-8 w-8 rounded-full p-0" 
                variant="default"
              >
                <span className="sr-only">Open user menu</span>
                <span className="font-medium">US</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem>Profile</DropdownMenuItem>
              <DropdownMenuItem>Settings</DropdownMenuItem>
              <DropdownMenuItem>Sign out</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  );
}
