import { useState, useCallback, useRef, useEffect } from "react";
import { useLeads } from "@/contexts/LeadContext";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Search, RefreshCw, Plus, User, Settings, Building2, X } from "lucide-react";
import { Link } from "wouter";
import { useToast } from "@/hooks/use-toast";
import { Lead } from "@shared/schema";
import { useAuth } from "@/hooks/useAuth";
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
  const { user } = useAuth();
  const searchTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  
  // Verificar se o usuário é admin (account_id = 1)
  const isAdmin = user?.account_id === 1;
  
  // Para debug
  console.log("User info:", user, "isAdmin:", isAdmin);
  
  // Focus maintenance function to be reused - defining it first to avoid reference errors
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
  
  // Handle search with debounce to prevent multiple rapid searches
  const handleSearch = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setSearchTerm(value);
    
    // Clear any existing timeout
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }
    
    // Maintain focus immediately when typing
    maintainFocus();
    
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
  
  // Setup multiple event listeners to ensure the search input maintains focus
  useEffect(() => {
    const inputElement = searchInputRef.current;
    
    // When input loses focus during search or while typing, regain focus immediately
    const handleFocusOut = () => {
      if (isSearching && inputElement) {
        // Focus back immediately
        maintainFocus();
      }
    };
    
    // Create a global click handler to check where the click happened
    // and refocus if necessary during active searching
    const handleGlobalClick = (e: MouseEvent) => {
      // If we're in searching mode and the click is outside the input
      if (isSearching && inputElement && e.target !== inputElement) {
        // Prevent the default action that might take focus
        e.preventDefault();
        
        // Return focus to our input element
        maintainFocus();
      }
    };
    
    // Global keydown to make sure keyboard navigation doesn't move focus
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if (isSearching && inputElement) {
        // Allow Tab key functionality without interference
        if (e.key !== 'Tab') {
          maintainFocus();
        }
      }
    };
    
    if (inputElement) {
      // Input-specific listeners
      inputElement.addEventListener('focusout', handleFocusOut);
      inputElement.addEventListener('blur', handleFocusOut);
      
      // Global listeners (only active during search)
      if (isSearching) {
        document.addEventListener('click', handleGlobalClick, { capture: true });
        document.addEventListener('keydown', handleGlobalKeyDown, { capture: true });
      }
    }
    
    return () => {
      // Clean up all listeners and timeouts
      if (inputElement) {
        inputElement.removeEventListener('focusout', handleFocusOut);
        inputElement.removeEventListener('blur', handleFocusOut);
      }
      
      document.removeEventListener('click', handleGlobalClick, { capture: true });
      document.removeEventListener('keydown', handleGlobalKeyDown, { capture: true });
      
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }
    };
  }, [isSearching, maintainFocus]);
  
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
          
          {isAdmin && (
            <Link href="/companies">
              <Button variant="outline" size="sm" className="text-gray-700">
                <Building2 className="h-4 w-4 mr-1" />
                Manage Companies
              </Button>
            </Link>
          )}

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
