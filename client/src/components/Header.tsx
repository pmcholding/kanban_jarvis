import { useState, useCallback, useRef, useEffect } from "react";
import { useLeads } from "@/contexts/LeadContext";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Search, RefreshCw, Plus, User, Settings, X } from "lucide-react";
import { Link } from "wouter";
import { useToast } from "@/hooks/use-toast";
import { Lead } from "@shared/schema";
import { 
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from "@/components/ui/dropdown-menu";

interface HeaderProps {
  onAddLead: () => void;
  onSearch?: (results: Lead[] | null) => void;
}

export default function Header({ onAddLead, onSearch }: HeaderProps) {
  const { refreshLeads, searchLeads } = useLeads();
  const [searchTerm, setSearchTerm] = useState("");
  const [searchResults, setSearchResults] = useState<Lead[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const { toast } = useToast();
  const searchTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  
  // Handle search with debounce to prevent multiple rapid searches
  const handleSearch = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setSearchTerm(value);
    
    // Clear any existing timeout
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }
    
    if (value.trim().length >= 2) {
      // Set a timeout to perform the search after user stops typing
      searchTimeoutRef.current = setTimeout(() => {
        performSearch(value);
      }, 500); // 500ms debounce
    } else {
      setSearchResults([]);
      if (onSearch) {
        onSearch(null);
      }
      setIsSearching(false);
    }
  };
  
  // Focus maintenance function to be reused
  const maintainFocus = useCallback(() => {
    if (searchInputRef.current) {
      requestAnimationFrame(() => {
        searchInputRef.current?.focus();
        
        // Place cursor at the end of input text
        if (searchInputRef.current?.value) {
          const length = searchInputRef.current.value.length;
          searchInputRef.current.setSelectionRange(length, length);
        }
      });
    }
  }, []);
  
  const performSearch = useCallback(async (term: string) => {
    if (term.trim().length < 2) return;
    
    // Setting this flag to prevent rapid changes while API call is in progress
    setIsSearching(true);
    
    try {
      // Force focus before API call to reduce delay
      maintainFocus();
      
      const results = await searchLeads(term);
      setSearchResults(results);
      
      // Pass results to parent component if callback exists
      if (onSearch) {
        onSearch(results.length > 0 ? results : null);
      }
      
      if (results.length === 0) {
        toast({
          title: "No results",
          description: `No leads found for "${term}"`,
        });
      }
    } catch (error) {
      console.error("Search error:", error);
    } finally {
      setIsSearching(false);
      
      // Force focus after API call completes
      maintainFocus();
    }
  }, [searchLeads, toast, onSearch, maintainFocus]);
  
  // Setup event listeners to ensure the search input maintains focus
  useEffect(() => {
    const inputElement = searchInputRef.current;
    
    // When input loses focus but is still in the search process, regain focus
    const handleFocusOut = () => {
      if (isSearching && inputElement) {
        // Use a small delay to allow other click events to process first
        setTimeout(() => {
          inputElement.focus();
        }, 10);
      }
    };
    
    if (inputElement) {
      inputElement.addEventListener('focusout', handleFocusOut);
    }
    
    return () => {
      // Clean up all listeners and timeouts
      if (inputElement) {
        inputElement.removeEventListener('focusout', handleFocusOut);
      }
      
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }
    };
  }, [isSearching]);
  
  const clearSearch = () => {
    // Clear any pending search timeout
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
      searchTimeoutRef.current = null;
    }
    
    setSearchTerm("");
    setSearchResults([]);
    setIsSearching(false);
    
    // Clear search results in parent
    if (onSearch) {
      onSearch(null);
    }
    
    // Restore focus to the search input after clearing
    maintainFocus();
  };

  const handleRefresh = () => {
    clearSearch();
    refreshLeads();
  };

  return (
    <header className="bg-white shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex justify-between items-center h-16">
        <div className="flex items-center">
          <h1 className="text-2xl font-semibold text-gray-800">Kanban NightBot</h1>
        </div>

        <div className="flex items-center space-x-4">
          <div className="relative">
            <Input
              type="text"
              placeholder="Search leads..."
              className="pl-10 pr-10 py-2"
              value={searchTerm}
              onChange={handleSearch}
              disabled={isSearching}
              ref={searchInputRef}
              autoComplete="off"
            />
            <Search className={`h-5 w-5 absolute left-3 top-2.5 ${isSearching ? 'text-primary animate-pulse' : 'text-gray-400'}`} />
            {searchTerm && (
              <button 
                onClick={clearSearch}
                className="absolute right-3 top-2.5 text-gray-400 hover:text-gray-600"
                title="Clear search"
              >
                <X className="h-5 w-5" />
              </button>
            )}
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
