import { Request, Response, NextFunction } from "express";

/**
 * Middleware para extrair account_id da URL ou definir um padrão
 * Formato da URL: /:account_id/api/...
 */
export function extractAccountId(req: Request, res: Response, next: NextFunction) {
  try {
    // Extrair account_id do caminho da URL
    const urlParts = req.originalUrl.split('/');
    
    // Se o caminho tem pelo menos 2 partes e a primeira parte está vazia (porque começa com /)
    if (urlParts.length >= 2 && urlParts[0] === '') {
      const potentialAccountId = urlParts[1];
      
      // Verificar se o potencial account_id não é 'api' nem 'assets' nem algum outro caminho de sistema
      if (potentialAccountId && 
          potentialAccountId !== 'api' && 
          potentialAccountId !== 'assets' && 
          potentialAccountId !== 'favicon.ico') {
        
        // Definir o account_id na requisição
        req.accountId = potentialAccountId;
        
        // Modificar o caminho da URL para remover o account_id
        // Por exemplo: /empresa1/api/leads -> /api/leads
        req.url = req.url.replace(`/${potentialAccountId}`, '');
      } else {
        // Se não tiver account_id explícito, usar o valor padrão
        req.accountId = "1";
      }
    } else {
      // Caminho não tem formato esperado, usar valor padrão
      req.accountId = "1";
    }
    
    // Prosseguir com a requisição
    next();
  } catch (error) {
    console.error("Erro ao extrair account_id:", error);
    req.accountId = "1"; // Valor padrão em caso de erro
    next();
  }
}

// Adicionar a propriedade accountId ao Request
declare global {
  namespace Express {
    interface Request {
      accountId?: string;
    }
  }
}