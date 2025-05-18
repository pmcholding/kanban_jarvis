import jwt from 'jsonwebtoken';
import { User } from '@shared/schema';

// Para um sistema de produção real, use uma variável de ambiente
const JWT_SECRET = process.env.JWT_SECRET || 'kanban-jarvis-secret-key';
const TOKEN_EXPIRY = '24h';

// Gerar token JWT
export function generateToken(user: User): string {
  const payload = {
    id: user.id,
    username: user.username
  };
  
  return jwt.sign(payload, JWT_SECRET, { expiresIn: TOKEN_EXPIRY });
}

// Verificar token JWT
export function verifyToken(token: string): any {
  return jwt.verify(token, JWT_SECRET);
}