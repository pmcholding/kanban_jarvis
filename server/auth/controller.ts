import { Request, Response } from 'express';
import { storage } from '../storage';
import { loginSchema, InsertAdmin } from '@shared/schema';
import { hashPassword, verifyPassword, generateToken } from './password';
import { sign } from 'jsonwebtoken';

// Chave secreta para assinar tokens JWT
const JWT_SECRET = process.env.JWT_SECRET || 'kanban-leads-secret-key';

/**
 * Registra um novo administrador
 */
export async function register(req: Request, res: Response) {
  try {
    // Validar os dados de entrada
    const adminData = req.body as InsertAdmin;
    
    // Verificar se o usuário já existe
    const existingAdmin = await storage.getAdminByUsername(adminData.username);
    if (existingAdmin) {
      return res.status(400).json({ 
        success: false, 
        message: 'Nome de usuário já está em uso' 
      });
    }

    // Verificar se o email já existe
    const existingEmail = await storage.getAdminByEmail(adminData.email);
    if (existingEmail) {
      return res.status(400).json({ 
        success: false, 
        message: 'Email já está em uso' 
      });
    }

    // Hash da senha antes de salvar
    const hashedPassword = await hashPassword(adminData.password);
    
    // Criar o administrador com a senha hasheada
    const admin = await storage.createAdmin({
      ...adminData,
      password: hashedPassword
    });

    // Remover a senha do objeto de retorno
    const { password, ...adminWithoutPassword } = admin;
    
    // Gerar token JWT para autenticação
    const token = sign(
      { id: admin.id, username: admin.username },
      JWT_SECRET,
      { expiresIn: '24h' }
    );

    return res.status(201).json({
      success: true,
      message: 'Administrador criado com sucesso',
      data: {
        admin: adminWithoutPassword,
        token
      }
    });
  } catch (error: any) {
    console.error('Erro ao registrar administrador:', error);
    return res.status(500).json({ 
      success: false, 
      message: 'Erro ao registrar administrador',
      error: error.message 
    });
  }
}

/**
 * Autentica um administrador existente
 */
export async function login(req: Request, res: Response) {
  try {
    // Validar dados de entrada
    const credentials = loginSchema.parse(req.body);
    
    // Buscar administrador pelo nome de usuário
    const admin = await storage.getAdminByUsername(credentials.username);
    if (!admin) {
      return res.status(401).json({ 
        success: false, 
        message: 'Credenciais inválidas' 
      });
    }

    // Verificar senha
    const isPasswordValid = await verifyPassword(
      credentials.password, 
      admin.password
    );
    
    if (!isPasswordValid) {
      return res.status(401).json({ 
        success: false, 
        message: 'Credenciais inválidas' 
      });
    }

    // Remover a senha do objeto de retorno
    const { password, ...adminWithoutPassword } = admin;
    
    // Gerar token JWT para autenticação
    const token = sign(
      { id: admin.id, username: admin.username },
      JWT_SECRET,
      { expiresIn: '24h' }
    );

    return res.status(200).json({
      success: true,
      message: 'Login realizado com sucesso',
      data: {
        admin: adminWithoutPassword,
        token
      }
    });
  } catch (error: any) {
    console.error('Erro ao fazer login:', error);
    return res.status(500).json({ 
      success: false, 
      message: 'Erro ao fazer login',
      error: error.message 
    });
  }
}

/**
 * Obtém o perfil do administrador autenticado
 */
export async function getProfile(req: Request, res: Response) {
  try {
    const adminId = req.user?.id;
    
    if (!adminId) {
      return res.status(401).json({
        success: false,
        message: 'Não autorizado'
      });
    }

    const admin = await storage.getAdmin(adminId);
    
    if (!admin) {
      return res.status(404).json({
        success: false,
        message: 'Administrador não encontrado'
      });
    }

    // Remover a senha do objeto de retorno
    const { password, ...adminWithoutPassword } = admin;

    return res.status(200).json({
      success: true,
      data: adminWithoutPassword
    });
  } catch (error: any) {
    console.error('Erro ao obter perfil:', error);
    return res.status(500).json({
      success: false,
      message: 'Erro ao obter perfil',
      error: error.message
    });
  }
}