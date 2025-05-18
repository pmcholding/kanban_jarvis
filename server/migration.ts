import { db } from './db';
import { sql } from 'drizzle-orm';

/**
 * Script para executar migração das tabelas existentes para suportar múltiplas empresas
 */
export async function runMigrations() {
  try {
    console.log("Iniciando migração para suporte a múltiplas empresas...");
    
    // 1. Verificar se a tabela companies já existe
    const companiesExist = await checkIfTableExists('companies');
    
    if (!companiesExist) {
      // Criar tabela companies
      await db.execute(sql`
        CREATE TABLE IF NOT EXISTS companies (
          id SERIAL PRIMARY KEY,
          name TEXT NOT NULL,
          webhook_token TEXT NOT NULL UNIQUE,
          created_at TIMESTAMP DEFAULT NOW(),
          updated_at TIMESTAMP DEFAULT NOW()
        )
      `);
      console.log("✅ Tabela 'companies' criada com sucesso");
      
      // Inserir empresa padrão (admin)
      await db.execute(sql`
        INSERT INTO companies (id, name, webhook_token)
        VALUES (1, 'Admin', '${generateWebhookToken()}')
        ON CONFLICT (id) DO NOTHING
      `);
      console.log("✅ Empresa padrão (Admin) criada com sucesso");
    } else {
      console.log("ℹ️ Tabela 'companies' já existe");
    }
    
    // 2. Adicionar coluna account_id à tabela users se não existir
    const userAccountIdExists = await checkIfColumnExists('users', 'account_id');
    
    if (!userAccountIdExists) {
      await db.execute(sql`
        ALTER TABLE users 
        ADD COLUMN account_id INTEGER DEFAULT 1
      `);
      console.log("✅ Coluna 'account_id' adicionada à tabela 'users'");
    } else {
      console.log("ℹ️ Coluna 'account_id' já existe na tabela 'users'");
    }
    
    // 3. Adicionar coluna account_id à tabela leads se não existir
    const leadAccountIdExists = await checkIfColumnExists('leads', 'account_id');
    
    if (!leadAccountIdExists) {
      await db.execute(sql`
        ALTER TABLE leads 
        ADD COLUMN account_id INTEGER DEFAULT 1
      `);
      console.log("✅ Coluna 'account_id' adicionada à tabela 'leads'");
    } else {
      console.log("ℹ️ Coluna 'account_id' já existe na tabela 'leads'");
    }
    
    // 4. Adicionar coluna account_id à tabela stages se não existir
    const stageAccountIdExists = await checkIfColumnExists('stages', 'account_id');
    
    if (!stageAccountIdExists) {
      await db.execute(sql`
        ALTER TABLE stages 
        ADD COLUMN account_id INTEGER DEFAULT 1
      `);
      console.log("✅ Coluna 'account_id' adicionada à tabela 'stages'");
    } else {
      console.log("ℹ️ Coluna 'account_id' já existe na tabela 'stages'");
    }
    
    console.log("✅ Migração concluída com sucesso!");
    return true;
  } catch (error) {
    console.error("❌ Erro ao executar migração:", error);
    return false;
  }
}

// Verificar se uma tabela existe
async function checkIfTableExists(tableName: string): Promise<boolean> {
  const result = await db.execute(sql`
    SELECT EXISTS (
      SELECT FROM information_schema.tables 
      WHERE table_schema = 'public'
      AND table_name = ${tableName}
    )
  `);
  
  return result.rows[0]?.exists === true;
}

// Verificar se uma coluna existe em uma tabela
async function checkIfColumnExists(tableName: string, columnName: string): Promise<boolean> {
  const result = await db.execute(sql`
    SELECT EXISTS (
      SELECT FROM information_schema.columns 
      WHERE table_schema = 'public'
      AND table_name = ${tableName}
      AND column_name = ${columnName}
    )
  `);
  
  return result.rows[0]?.exists === true;
}

// Gerar token para webhook
function generateWebhookToken(): string {
  return Array.from({ length: 32 }, () => 
    Math.floor(Math.random() * 16).toString(16)
  ).join('');
}