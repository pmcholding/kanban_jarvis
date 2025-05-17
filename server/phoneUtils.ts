/**
 * Funções utilitárias para lidar com números de telefone
 */

/**
 * Normaliza um número de telefone removendo caracteres não numéricos
 * e garantindo um formato consistente para comparação
 */
export function normalizePhoneNumber(phone: string): string {
  if (!phone) return '';
  
  // Remove todos os caracteres não numéricos
  let normalized = phone.replace(/\D/g, '');
  
  // Se começar com zero, remover (código de área local em alguns países)
  if (normalized.startsWith('0')) {
    normalized = normalized.substring(1);
  }
  
  // Se tiver código de país +55 (Brasil), remover o + e manter apenas os números
  if (normalized.startsWith('55') && normalized.length > 10) {
    // Verificar se o número tem comprimento suficiente para ser um número
    // completo com código de país, se sim, podemos considerar que o 55 é código de país
    normalized = normalized.substring(2);
  }
  
  // Retornar os últimos 9 dígitos (suficiente para comparação no Brasil e em muitos países)
  // Se o número for menor que 9 dígitos, retorna o número completo
  return normalized.length > 9 ? normalized.slice(-9) : normalized;
}

/**
 * Compara dois números de telefone para verificar se são o mesmo número,
 * independentemente de formatação ou códigos de país/área
 */
export function areSamePhoneNumber(phone1: string, phone2: string): boolean {
  if (!phone1 || !phone2) return false;
  
  const normalized1 = normalizePhoneNumber(phone1);
  const normalized2 = normalizePhoneNumber(phone2);
  
  // Se algum dos números normalizados for muito curto, usar comparação parcial
  if (normalized1.length < 8 || normalized2.length < 8) {
    // Comparação parcial para números curtos (verifica se um contém o outro)
    return normalized1.includes(normalized2) || normalized2.includes(normalized1);
  }
  
  // Comparação dos últimos dígitos (mais relevantes)
  return normalized1 === normalized2;
}