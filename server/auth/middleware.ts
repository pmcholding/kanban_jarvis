import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

// Estender o tipo Request para incluir o user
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
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN
    
    if (!token) {
        return res.status(401).json({ message: 'Autenticação necessária' });
    }
    
    jwt.verify(token, process.env.JWT_SECRET!, (err: any, user: any) => {
        if (err) {
            return res.status(403).json({ message: 'Token inválido ou expirado' });
        }
        
        req.user = user;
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
    
    // Aqui poderíamos verificar se o usuário tem alguma role específica
    // Por enquanto, consideramos que qualquer usuário autenticado é admin
    
    next();
}