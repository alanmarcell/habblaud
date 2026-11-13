// Render experimental das variações do mapa (cópia local, não vai para produção): ?v=N na URL escolhe a variação.
export function variante(): number {
  try {
    const v = new URLSearchParams((globalThis as { location?: { search?: string } }).location?.search ?? '').get('v');
    return v ? Number(v) : 0;
  } catch {
    return 0;
  }
}
/** Variação 2 e 4: avenida horizontal na altura da praça, de ponta a ponta. */
export const AVENIDA = (): boolean => [2, 4].includes(variante());
/** Variação 7: uma coluna de jardim entre as estruturas do mesmo setor. */
export const ILHAS = (): boolean => variante() === 7;
