import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";

export default function Home() {
  const { user } = useAuth();
  const isAdmin = user?.account_id === 1;

  return (
    <div className="min-h-screen bg-gray-50">
      <main className="container mx-auto px-4 py-10">
        <div className="text-center mb-10">
          <h1 className="text-4xl font-bold text-gray-900 mb-4">Bem-vindo ao Kanban Jarvis</h1>
          <p className="text-lg text-gray-600 max-w-2xl mx-auto">
            Sistema de gerenciamento de leads com integração com Chatwoot.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-3xl mx-auto">
          <div className="bg-white rounded-lg shadow p-8 flex flex-col items-center text-center">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-12 w-12 text-blue-500 mb-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="3" width="7" height="7" />
              <rect x="14" y="3" width="7" height="7" />
              <rect x="14" y="14" width="7" height="7" />
              <rect x="3" y="14" width="7" height="7" />
            </svg>
            <h2 className="text-2xl font-semibold mb-2">Quadro Kanban</h2>
            <p className="text-gray-600 mb-6">
              Visualize e gerencie seus leads em um quadro Kanban intuitivo.
            </p>
            <Link href="/kanban">
              <Button className="w-full bg-blue-500 hover:bg-blue-600">
                Acessar Kanban
              </Button>
            </Link>
          </div>

          <div className="bg-white rounded-lg shadow p-8 flex flex-col items-center text-center">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-12 w-12 text-blue-500 mb-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
            </svg>
            <h2 className="text-2xl font-semibold mb-2">Estágios</h2>
            <p className="text-gray-600 mb-6">
              Configure os estágios do seu funil de vendas.
            </p>
            <Link href="/stages">
              <Button className="w-full" variant="outline">
                Gerenciar Estágios
              </Button>
            </Link>
          </div>
        </div>

        {isAdmin && (
          <div className="flex justify-center mt-8">
            <div className="flex gap-4">
              <Link href="/companies/view">
                <Button variant="outline" className="border-blue-500 text-blue-500 hover:bg-blue-50">
                  Ver Empresas
                </Button>
              </Link>
              <Link href="/companies/add">
                <Button variant="outline" className="border-green-500 text-green-500 hover:bg-green-50">
                  Adicionar Empresa
                </Button>
              </Link>
            </div>
          </div>
        )}

        <div className="mt-12 text-center">
          <p className="text-gray-500">
            © {new Date().getFullYear()} Kanban Jarvis | Versão 1.0
          </p>
        </div>
      </main>
    </div>
  );
}