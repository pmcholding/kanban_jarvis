import { Request, Response, NextFunction } from 'express';
import { verify } from 'jsonwebtoken';
import { storage } from '../storage';

// Chave secreta para assinar tokens JWT
const JWT_SECRET = process.env.JWT_SECRET || 'kanban-leads-secret-key';

// Extende o tipo Request para incluir o usuário autenticado
declare global {
  namespace Express {
    interface Request {
      user?: {
        id: number;
        username: string;
      };
    }
  }
}

/**
 * Middleware para verificar o token JWT
 */
export function authenticateToken(req: Request, res: Response, next: NextFunction) {
  // Obter o token do cabeçalho Authorization
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Token de autenticação não fornecido'
    });
  }

  // Verificar o token
  verify(token, JWT_SECRET, async (err: any, decoded: any) => {
    if (err) {
      return res.status(403).json({
        success: false,
        message: 'Token inválido ou expirado'
      });
    }

    // Verificar se o admin ainda existe no banco de dados
    const admin = await storage.getAdmin(decoded.id);
    if (!admin) {
      return res.status(403).json({
        success: false,
        message: 'Usuário não encontrado'
      });
    }

    // Adicionar dados do usuário ao objeto request
    req.user = {
      id: decoded.id,
      username: decoded.username
    };

    next();
  });
}

/**
 * Middleware para verificar se é administrador
 * Deve ser usado após o authenticateToken
 */
export function isAdmin(req: Request, res: Response, next: NextFunction) {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: 'Não autenticado'
    });
  }

  // O usuário já está autenticado como admin pelo token
  next();
}