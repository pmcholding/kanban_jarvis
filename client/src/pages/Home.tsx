import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { useSession } from "../contexts/SessionContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { PlusCircle, Edit, Trash2 } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

// Obter empresas do localStorage ou usar um padrão inicial
const getCompaniesFromStorage = (): { id: string; name: string }[] => {
  const stored = localStorage.getItem('kanban-companies');
  if (stored) {
    try {
      return JSON.parse(stored);
    } catch (e) {
      console.error("Erro ao carregar empresas do localStorage:", e);
    }
  }
  
  // Lista padrão de empresas caso não haja dados salvos
  return [
    { id: "1", name: "Empresa 1" },
    { id: "2", name: "Empresa 2" },
    { id: "3", name: "Empresa 3" },
  ];
};

export default function Home() {
  const [, setLocation] = useLocation();
  const { setAccountId } = useSession();
  const [selectedCompany, setSelectedCompany] = useState<string | null>(null);
  const [companies, setCompanies] = useState(getCompaniesFromStorage);
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [showEditDialog, setShowEditDialog] = useState(false);
  const [newCompanyName, setNewCompanyName] = useState("");
  const [editingCompany, setEditingCompany] = useState<{id: string, name: string} | null>(null);

  // Salvar empresas no localStorage sempre que houver mudanças
  useEffect(() => {
    localStorage.setItem('kanban-companies', JSON.stringify(companies));
  }, [companies]);

  // Função para navegar para o kanban com o ID da empresa diretamente na URL
  const navigateToKanban = (accountId?: string) => {
    if (accountId) {
      // Navegar diretamente para a URL com ID da empresa (ex: /1, /2, etc)
      setAccountId(accountId);
      setLocation(`/${accountId}`);
    } else {
      // Acessar o kanban geral sem ID de empresa na URL
      setAccountId(null);
      setLocation("/kanban");
    }
  };
  
  // Função para adicionar uma nova empresa
  const addCompany = () => {
    if (!newCompanyName.trim()) return;
    
    // Gerar novo ID (próximo número disponível)
    const ids = companies.map(c => parseInt(c.id)).filter(id => !isNaN(id));
    const nextId = ids.length > 0 ? Math.max(...ids) + 1 : 1;
    
    // Adicionar nova empresa
    setCompanies([...companies, { id: nextId.toString(), name: newCompanyName }]);
    setNewCompanyName("");
    setShowAddDialog(false);
  };
  
  // Função para atualizar uma empresa existente
  const updateCompany = () => {
    if (!editingCompany || !newCompanyName.trim()) return;
    
    setCompanies(companies.map(company => 
      company.id === editingCompany.id 
        ? { ...company, name: newCompanyName } 
        : company
    ));
    
    setNewCompanyName("");
    setEditingCompany(null);
    setShowEditDialog(false);
  };
  
  // Função para remover uma empresa
  const removeCompany = (id: string) => {
    if (confirm(`Tem certeza que deseja remover esta empresa? Isso não removerá os leads associados a ela.`)) {
      setCompanies(companies.filter(company => company.id !== id));
    }
  };
  
  // Função para iniciar a edição de uma empresa
  const startEditing = (company: {id: string, name: string}) => {
    setEditingCompany(company);
    setNewCompanyName(company.name);
    setShowEditDialog(true);
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-gradient-to-b from-blue-50 to-indigo-100 p-4">
      <div className="text-center mb-6">
        <h1 className="text-4xl font-bold text-gray-800 mb-2">Kanban de Leads</h1>
        <p className="text-xl text-gray-600 mb-4">Selecione uma empresa para acessar seu quadro de leads</p>
        
        <Button 
          onClick={() => setShowAddDialog(true)} 
          className="bg-green-600 hover:bg-green-700 text-white"
        >
          <PlusCircle className="mr-2 h-4 w-4" /> Adicionar Nova Empresa
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 w-full max-w-5xl">
        {companies.map(company => (
          <Card 
            key={company.id}
            className={`cursor-pointer transition-all hover:shadow-lg ${
              selectedCompany === company.id ? 'ring-2 ring-blue-500 shadow-md' : ''
            }`}
            onClick={() => setSelectedCompany(company.id)}
          >
            <CardHeader className="pb-2">
              <div className="flex justify-between items-start">
                <div>
                  <CardTitle>{company.name}</CardTitle>
                  <CardDescription>ID: {company.id}</CardDescription>
                </div>
                <div className="flex space-x-1">
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    onClick={(e) => {
                      e.stopPropagation();
                      startEditing(company);
                    }}
                    className="h-8 w-8 p-0"
                  >
                    <Edit className="h-4 w-4" />
                  </Button>
                  <Button 
                    variant="ghost" 
                    size="sm"
                    onClick={(e) => {
                      e.stopPropagation();
                      removeCompany(company.id);
                    }}
                    className="h-8 w-8 p-0 text-red-500 hover:text-red-700"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-gray-500">
                Acesse o quadro Kanban exclusivo para esta empresa.
              </p>
              <p className="text-xs text-blue-600 mt-2">
                URL: {window.location.origin}/{company.id}
              </p>
              <p className="text-xs text-gray-500 mt-1">
                Webhook URL: {window.location.origin}/api/webhook/chatwoot?accountId={company.id}
              </p>
            </CardContent>
            <CardFooter>
              <Button 
                className="w-full" 
                onClick={(e) => {
                  e.stopPropagation();
                  navigateToKanban(company.id);
                }}
              >
                Acessar Kanban
              </Button>
            </CardFooter>
          </Card>
        ))}

        {/* Opção para acessar sem selecionar empresa */}
        <Card className="cursor-pointer transition-all hover:shadow-lg border-dashed">
          <CardHeader>
            <CardTitle>Visualizar Tudo</CardTitle>
            <CardDescription>Todos os leads (sem filtro)</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-gray-500">
              Acesse todos os leads de todas as empresas.
            </p>
          </CardContent>
          <CardFooter>
            <Button 
              variant="outline" 
              className="w-full"
              onClick={() => navigateToKanban()}
            >
              Acessar geral
            </Button>
          </CardFooter>
        </Card>
      </div>

      {/* Dialog para adicionar nova empresa */}
      <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Adicionar Nova Empresa</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <Label htmlFor="company-name">Nome da Empresa</Label>
            <Input
              id="company-name"
              value={newCompanyName}
              onChange={(e) => setNewCompanyName(e.target.value)}
              placeholder="Digite o nome da empresa"
              className="mt-2"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddDialog(false)}>
              Cancelar
            </Button>
            <Button onClick={addCompany}>
              Adicionar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog para editar empresa */}
      <Dialog open={showEditDialog} onOpenChange={setShowEditDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Editar Empresa</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <Label htmlFor="edit-company-name">Nome da Empresa</Label>
            <Input
              id="edit-company-name"
              value={newCompanyName}
              onChange={(e) => setNewCompanyName(e.target.value)}
              placeholder="Digite o novo nome da empresa"
              className="mt-2"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowEditDialog(false)}>
              Cancelar
            </Button>
            <Button onClick={updateCompany}>
              Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
