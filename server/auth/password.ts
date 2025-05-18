import bcrypt from 'bcryptjs';
import crypto from 'crypto';

// Número de rounds para o salt do bcrypt
const SALT_ROUNDS = 10;

/**
 * Gera um hash seguro para a senha
 * @param password Senha em texto puro
 * @returns Hash seguro da senha
 */
export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, SALT_ROUNDS);
}

/**
 * Verifica se a senha fornecida corresponde ao hash armazenado
 * @param password Senha em texto puro
 * @param hashedPassword Hash armazenado da senha
 * @returns Verdadeiro se a senha corresponder ao hash
 */
export async function verifyPassword(password: string, hashedPassword: string): Promise<boolean> {
  return bcrypt.compare(password, hashedPassword);
}

/**
 * Gera um token aleatório para uso em webhooks ou recuperação de senha
 * @returns String aleatória que pode ser usada como token
 */
export function generateToken(): string {
  // Gera um token aleatório de 32 caracteres (16 bytes em hex)
  return crypto.randomBytes(16).toString('hex');
}