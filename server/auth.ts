import { Request, Response, NextFunction } from 'express';
import * as bcrypt from 'bcryptjs';
import { db } from './db';
import { users, User } from '@shared/schema';
import { eq } from 'drizzle-orm';
import { generateToken, verifyToken } from './jwtUtil';

// Hash da senha antes de salvar no banco
export async function hashPassword(password: string): Promise<string> {
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(password, salt);
}

// Verificar se a senha está correta
export async function verifyPassword(password: string, hashedPassword: string): Promise<boolean> {
  return bcrypt.compare(password, hashedPassword);
}

// Re-exportar funções de JWT
export { generateToken, verifyToken };

// Middleware de autenticação para proteger rotas
// Extendendo a interface Request para incluir o usuário autenticado
declare global {
  namespace Express {
    interface Request {
      user?: any;
    }
  }
}

export function isAuthenticated(req: Request, res: Response, next: NextFunction) {
  try {
    const token = req.headers.authorization?.split(' ')[1];
    
    if (!token) {
      return res.status(401).json({ 
        message: 'Acesso não autorizado. Token não fornecido.'
      });
    }
    
    const decoded = verifyToken(token);
    req.user = decoded;
    next();
  } catch (error) {
    console.error('Erro na autenticação:', error);
    return res.status(401).json({ 
      message: 'Acesso não autorizado. Token inválido.'
    });
  }
}

// Verificar se o usuário admin existe, senão criar
export async function createDefaultAdminIfNeeded() {
  try {
    // Verificar se já existe um usuário admin
    const existingAdmin = await db
      .select()
      .from(users)
      .where(eq(users.username, 'admin'))
      .limit(1);
    
    if (existingAdmin.length === 0) {
      // Criar usuário admin padrão
      const hashedPassword = await hashPassword('kanban123');
      
      await db.insert(users).values({
        username: 'admin',
        password: hashedPassword
      });
      
      console.log('✅ Usuário admin padrão criado com sucesso');
    } else {
      console.log('ℹ️ Usuário admin já existe');
    }
  } catch (error) {
    console.error('❌ Erro ao criar usuário admin:', error);
  }
}