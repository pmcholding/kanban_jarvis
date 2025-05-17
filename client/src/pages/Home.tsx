import { useState } from "react";
import { useLocation } from "wouter";
import { useSession } from "../contexts/SessionContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";

// Lista de empresas (normalmente viria de uma API)
const companies = [
  { id: "1", name: "Empresa 1" },
  { id: "2", name: "Empresa 2" },
  { id: "3", name: "Empresa 3" },
];

export default function Home() {
  const [, setLocation] = useLocation();
  const { setAccountId } = useSession();
  const [selectedCompany, setSelectedCompany] = useState<string | null>(null);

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

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-gradient-to-b from-blue-50 to-indigo-100 p-4">
      <div className="text-center mb-10">
        <h1 className="text-4xl font-bold text-gray-800 mb-2">Kanban de Leads</h1>
        <p className="text-xl text-gray-600">Selecione uma empresa para acessar seu quadro de leads</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 w-full max-w-4xl">
        {companies.map(company => (
          <Card 
            key={company.id}
            className={`cursor-pointer transition-all hover:shadow-lg ${
              selectedCompany === company.id ? 'ring-2 ring-blue-500 shadow-md' : ''
            }`}
            onClick={() => setSelectedCompany(company.id)}
          >
            <CardHeader>
              <CardTitle>{company.name}</CardTitle>
              <CardDescription>ID: {company.id}</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-gray-500">
                Acesse o quadro Kanban exclusivo para esta empresa.
              </p>
              <p className="text-xs text-blue-600 mt-2">
                URL: {window.location.origin}/{company.id}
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
    </div>
  );
}
