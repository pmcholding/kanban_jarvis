import { db } from "./db";
import { sql } from "drizzle-orm";

/**
 * Executa as migrações necessárias para o banco de dados
 * Esta função deve ser chamada no início da aplicação
 */
export async function runMigrations() {
  console.log("Verificando e executando migrações necessárias...");
  
  try {
    // Verificar se a coluna account_id existe na tabela stages
    const stagesColumns = await db.execute(sql`
      SELECT column_name 
      FROM information_schema.columns 
      WHERE table_name = 'stages' AND column_name = 'account_id'
    `);
    
    // Se a coluna não existir, criar
    if (stagesColumns.rows.length === 0) {
      console.log("Adicionando coluna account_id à tabela stages...");
      await db.execute(sql`
        ALTER TABLE stages 
        ADD COLUMN account_id TEXT NOT NULL DEFAULT '1'
      `);
      console.log("✅ Coluna account_id adicionada à tabela stages");
    } else {
      console.log("Coluna account_id já existe na tabela stages");
    }
    
    // Verificar se a coluna account_id existe na tabela leads
    const leadsColumns = await db.execute(sql`
      SELECT column_name 
      FROM information_schema.columns 
      WHERE table_name = 'leads' AND column_name = 'account_id'
    `);
    
    // Se a coluna não existir, criar
    if (leadsColumns.rows.length === 0) {
      console.log("Adicionando coluna account_id à tabela leads...");
      await db.execute(sql`
        ALTER TABLE leads 
        ADD COLUMN account_id TEXT NOT NULL DEFAULT '1'
      `);
      console.log("✅ Coluna account_id adicionada à tabela leads");
    } else {
      console.log("Coluna account_id já existe na tabela leads");
    }
    
    console.log("✅ Todas as migrações foram concluídas com sucesso!");
    return true;
  } catch (error) {
    console.error("❌ Erro durante a execução das migrações:", error);
    return false;
  }
}