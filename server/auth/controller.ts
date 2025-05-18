import { Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { storage } from '../storage';
import { hashPassword, verifyPassword } from './password';
import { Admin, InsertAdmin, loginSchema } from '@shared/schema';

// Chave secreta usada para assinar os tokens (em produção, usar variável de ambiente)
const JWT_SECRET = process.env.JWT_SECRET || 'sua-chave-secreta-deve-ser-alterada-em-producao';

/**
 * Registra um novo administrador
 */
export async function register(req: Request, res: Response) {
    try {
        // Verificar se já existem administradores
        const admins = await storage.getAllAdmins();
        
        // Se já existe um administrador e não estamos em modo de desenvolvimento, bloquear
        if (admins.length > 0 && process.env.NODE_ENV !== 'development') {
            return res.status(403).json({ 
                message: 'Registro de administradores desabilitado. Contate o suporte.'
            });
        }
        
        const { username, password, email, name } = req.body;
        
        // Verificar se o usuário já existe
        const existingUser = await storage.getAdminByUsername(username);
        if (existingUser) {
            return res.status(409).json({ message: 'Usuário já existe' });
        }
        
        // Verificar se o email já existe
        const existingEmail = await storage.getAdminByEmail(email);
        if (existingEmail) {
            return res.status(409).json({ message: 'Email já está em uso' });
        }
        
        // Hash da senha
        const hashedPassword = await hashPassword(password);
        
        // Criar o administrador
        const admin = await storage.createAdmin({
            username,
            password: hashedPassword,
            email,
            name
        });
        
        // Não retornar a senha no response
        const { password: _, ...adminData } = admin;
        
        // Gerar token JWT
        const token = jwt.sign({ id: admin.id, username: admin.username }, JWT_SECRET, {
            expiresIn: '24h'
        });
        
        return res.status(201).json({
            message: 'Administrador registrado com sucesso',
            admin: adminData,
            token
        });
    } catch (error) {
        console.error('Erro ao registrar administrador:', error);
        return res.status(500).json({ message: 'Erro ao registrar administrador' });
    }
}

/**
 * Autentica um administrador existente
 */
export async function login(req: Request, res: Response) {
    try {
        // Validar dados de login
        const validatedData = loginSchema.parse(req.body);
        const { username, password } = validatedData;
        
        // Buscar o administrador pelo username
        const admin = await storage.getAdminByUsername(username);
        if (!admin) {
            return res.status(401).json({ message: 'Usuário ou senha inválidos' });
        }
        
        // Verificar a senha
        const passwordValid = await verifyPassword(password, admin.password);
        if (!passwordValid) {
            return res.status(401).json({ message: 'Usuário ou senha inválidos' });
        }
        
        // Não retornar a senha no response
        const { password: _, ...adminData } = admin;
        
        // Gerar token JWT
        const token = jwt.sign({ id: admin.id, username: admin.username }, JWT_SECRET, {
            expiresIn: '24h'
        });
        
        return res.json({
            message: 'Login bem-sucedido',
            admin: adminData,
            token
        });
    } catch (error) {
        console.error('Erro ao autenticar administrador:', error);
        return res.status(500).json({ message: 'Erro ao processar login' });
    }
}

/**
 * Obtém o perfil do administrador autenticado
 */
export async function getProfile(req: Request, res: Response) {
    try {
        if (!req.user) {
            return res.status(401).json({ message: 'Autenticação necessária' });
        }
        
        const admin = await storage.getAdmin(req.user.id);
        if (!admin) {
            return res.status(404).json({ message: 'Administrador não encontrado' });
        }
        
        // Não retornar a senha no response
        const { password, ...adminData } = admin;
        
        return res.json(adminData);
    } catch (error) {
        console.error('Erro ao obter perfil:', error);
        return res.status(500).json({ message: 'Erro ao obter perfil' });
    }
}