import type { ParsedEvent } from '../types';

export interface Trecho {
  tipo: string;
  passageiro: string;
  codigoReserva: string;
  voo: string;
  origem: string;
  destino: string;
  data: string;
  partida: string;
  chegada: string;
}

export interface Regra {
  horas?: number;
  dias?: number;
  hora?: string;
}

export const ANTECEDENCIA_POR_COMPANHIA: Record<string, Regra>;
export const ANTECEDENCIA_PADRAO: Regra;
export function extrairPassagem(texto: string): Trecho[];
export function regraDaCompanhia(voo: string): Regra;
export function lembreteDoTrecho(trecho: Trecho, regra?: Regra): { date: string; time: string };
export function eventosDeCheckin(texto: string): ParsedEvent[];
