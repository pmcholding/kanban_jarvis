import { Request, Response } from "express";
import { storage } from "../storage";
import { LoginCredentials, InsertAdmin } from "@shared/schema";
import { hashPassword, verifyPassword } from "./password";
import jwt from "jsonwebtoken";

if (!process.env.JWT_SECRET) {
  // Em desenvolvimento, usamos uma chave padrão
  process.env.JWT_SECRET = "local-dev-secret-key-change-in-production";
}

/**
 * Registra um novo administrador
 */
export async function register(req: Request, res: Response) {
  try {
    const userData: InsertAdmin = req.body;
    
    // Verificar se já existe usuário ou email
    const existingUsername = await storage.getAdminByUsername(userData.username);
    if (existingUsername) {
      return res.status(400).json({ message: "Este nome de usuário já está em uso" });
    }
    
    const existingEmail = await storage.getAdminByEmail(userData.email);
    if (existingEmail) {
      return res.status(400).json({ message: "Este email já está em uso" });
    }
    
    // Hash da senha
    const hashedPassword = await hashPassword(userData.password);
    
    // Criar o administrador
    const admin = await storage.createAdmin({
      ...userData,
      password: hashedPassword,
    });
    
    // Gerar token JWT
    const token = jwt.sign(
      { id: admin.id, username: admin.username },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );
    
    // Enviar resposta sem a senha
    const { password, ...adminWithoutPassword } = admin;
    
    return res.status(201).json({
      message: "Administrador registrado com sucesso",
      token,
      admin: adminWithoutPassword,
    });
  } catch (error) {
    console.error("Erro ao registrar administrador:", error);
    return res.status(500).json({ message: "Erro ao registrar administrador" });
  }
}

/**
 * Autentica um administrador existente
 */
export async function login(req: Request, res: Response) {
  try {
    const credentials: LoginCredentials = req.body;
    
    // Buscar o administrador pelo username
    const admin = await storage.getAdminByUsername(credentials.username);
    if (!admin) {
      return res.status(401).json({ message: "Credenciais inválidas" });
    }
    
    // Verificar a senha
    const isPasswordValid = await verifyPassword(credentials.password, admin.password);
    if (!isPasswordValid) {
      return res.status(401).json({ message: "Credenciais inválidas" });
    }
    
    // Gerar token JWT
    const token = jwt.sign(
      { id: admin.id, username: admin.username },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );
    
    // Enviar resposta sem a senha
    const { password, ...adminWithoutPassword } = admin;
    
    return res.json({
      message: "Login realizado com sucesso",
      token,
      admin: adminWithoutPassword,
    });
  } catch (error) {
    console.error("Erro ao fazer login:", error);
    return res.status(500).json({ message: "Erro ao fazer login" });
  }
}

/**
 * Obtém o perfil do administrador autenticado
 */
export async function getProfile(req: Request, res: Response) {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ message: "Não autorizado" });
    }
    
    const admin = await storage.getAdmin(userId);
    if (!admin) {
      return res.status(404).json({ message: "Administrador não encontrado" });
    }
    
    // Enviar resposta sem a senha
    const { password, ...adminWithoutPassword } = admin;
    
    return res.json(adminWithoutPassword);
  } catch (error) {
    console.error("Erro ao obter perfil:", error);
    return res.status(500).json({ message: "Erro ao obter perfil do administrador" });
  }
}