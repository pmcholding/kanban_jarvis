import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { storage } from '../storage';

// Declaração para estender o tipo Request do Express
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

// Chave secreta usada para assinar os tokens (em produção, usar variável de ambiente)
const JWT_SECRET = process.env.JWT_SECRET || 'sua-chave-secreta-deve-ser-alterada-em-producao';

/**
 * Middleware para verificar o token JWT
 */
export function authenticateToken(req: Request, res: Response, next: NextFunction) {
    // Obter o token do cabeçalho Authorization
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

    if (!token) {
        return res.status(401).json({ message: 'Token de autenticação não fornecido' });
    }

    // Verificar o token
    jwt.verify(token, JWT_SECRET, async (err: any, decoded: any) => {
        if (err) {
            return res.status(403).json({ message: 'Token inválido ou expirado' });
        }

        // Verificar se o usuário existe no banco
        const admin = await storage.getAdmin(decoded.id);
        if (!admin) {
            return res.status(403).json({ message: 'Usuário não encontrado' });
        }

        // Adicionar o usuário ao objeto de requisição
        req.user = {
            id: decoded.id,
            username: decoded.username,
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
        return res.status(401).json({ message: 'Autenticação necessária' });
    }
    
    // Aqui poderíamos verificar permissões específicas de administrador, se necessário
    // Por enquanto, apenas verificamos se o usuário foi autenticado
    
    next();
}