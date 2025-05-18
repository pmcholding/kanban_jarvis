import { db } from './db';
import { companies, InsertCompany, Company } from '@shared/schema';
import { eq } from 'drizzle-orm';
import crypto from 'crypto';

// Gerar um token único para o webhook da empresa
function generateWebhookToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

// Criar uma nova empresa com token de webhook
export async function createCompany(companyData: InsertCompany): Promise<Company> {
  const webhookToken = generateWebhookToken();
  
  const [newCompany] = await db.insert(companies)
    .values({
      ...companyData,
      webhook_token: webhookToken
    })
    .returning();
    
  return newCompany;
}

// Listar todas as empresas
export async function getAllCompanies(): Promise<Company[]> {
  return db.select().from(companies).orderBy(companies.name);
}

// Obter uma empresa pelo ID
export async function getCompanyById(id: number): Promise<Company | undefined> {
  const [company] = await db
    .select()
    .from(companies)
    .where(eq(companies.id, id));
    
  return company;
}

// Obter uma empresa pelo token de webhook
export async function getCompanyByWebhookToken(token: string): Promise<Company | undefined> {
  const [company] = await db
    .select()
    .from(companies)
    .where(eq(companies.webhook_token, token));
    
  return company;
}

// Atualizar uma empresa
export async function updateCompany(id: number, data: Partial<Company>): Promise<Company | undefined> {
  // Não permitir atualizar o webhook_token
  const { webhook_token, ...updateData } = data;
  
  const [updatedCompany] = await db
    .update(companies)
    .set({ ...updateData, updated_at: new Date() })
    .where(eq(companies.id, id))
    .returning();
    
  return updatedCompany;
}

// Deletar uma empresa
export async function deleteCompany(id: number): Promise<boolean> {
  // Não permitir deletar a empresa admin (id 1)
  if (id === 1) {
    return false;
  }
  
  const result = await db
    .delete(companies)
    .where(eq(companies.id, id))
    .returning({ id: companies.id });
    
  return result.length > 0;
}

// Gerar URL do webhook para a empresa
export function getWebhookUrl(company: Company, baseUrl: string): string {
  return `${baseUrl}/api/webhook/chatwoot/${company.webhook_token}`;
}

// Gerar URL de acesso para a empresa
export function getCompanyAccessUrl(company: Company, baseUrl: string): string {
  return `${baseUrl}/account/${company.id}`;
}