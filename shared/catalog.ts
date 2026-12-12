export interface HamburguerCatalogItem {
  readonly id: string;
  readonly nome: string;
  readonly preco: number;
  readonly descricao: string;
  readonly imagem: string;
  readonly destaque?: string;
}

export interface MolhoCatalogItem {
  readonly id: string;
  readonly nome: string;
}

export interface AdicionalCatalogItem {
  readonly id: string;
  readonly nome: string;
  readonly preco: number;
}

export interface BebidaCatalogItem {
  readonly id: string;
  readonly nome: string;
  readonly volume: string;
  readonly preco: number;
  readonly imagem: string;
}

export const ESTABELECIMENTO = {
  nome: "OM Burguer",
  slogan: "Lanches do tamanho da sua fome",
  subtitulo: "Todos os lanches são feitos com pão de brioche e hambúrgueres artesanais.",
  endereco: "Rua José Torres, Curimatá-PI",
  instagram: "@om_burguer01",
  instagramUrl: "https://www.instagram.com/om_burguer01/",
  whatsappDisplay: "(89) 98104-9696",
  whatsappDigits: "5589981049696",
  horario: "18h30 às 23h30",
  tempoEstimadoPadrao: "35 a 55 minutos",
  pixChavePadrao: "89981049696",
  taxaEntrega: 4.0,
} as const;

export const HAMBURGUERES: readonly HamburguerCatalogItem[] = [
  {
    id: "om_classico",
    nome: "OM-Clássico",
    preco: 18.0,
    descricao: "Pão brioche, hambúrguer artesanal 130g, queijo cheddar, alface, tomate e molho especial.",
    imagem: "/items/om-classico.jpg",
  },
  {
    id: "x_bacon",
    nome: "X-Bacon",
    preco: 20.0,
    descricao: "Pão brioche, hambúrguer artesanal 130g, queijo cheddar, bacon crocante, alface, tomate e molho especial.",
    imagem: "/items/x-bacon.jpg",
    destaque: "Mais pedido",
  },
  {
    id: "x_salada",
    nome: "X-Salada",
    preco: 20.0,
    descricao: "Pão brioche, hambúrguer artesanal 130g, queijo cheddar, milho, alface, tomate e molho especial.",
    imagem: "/items/x-salada.jpg",
  },
  {
    id: "om_insano",
    nome: "OM-Insano",
    preco: 35.0,
    descricao:
      "Pão brioche, hambúrguer artesanal 130g, queijo cheddar, cebola caramelizada, bacon, molho cheddar, alface, tomate e molho especial.",
    imagem: "/items/om-insano.jpg",
    destaque: "Especial da casa",
  },
  {
    id: "om_duplo",
    nome: "OM-Duplo",
    preco: 30.0,
    descricao: "Pão brioche, dois hambúrgueres artesanais 130g, queijo cheddar, bacon e molho especial.",
    imagem: "/items/om-duplo.jpg",
    destaque: "260g de carne",
  },
  {
    id: "x_tudo",
    nome: "X-Tudo",
    preco: 30.0,
    descricao:
      "Pão brioche, hambúrguer artesanal 130g, queijo cheddar, bacon, calabresa, ovo, cebola, tomate, alface e molho especial.",
    imagem: "/items/x-tudo.jpg",
  },
  {
    id: "x_picanha",
    nome: "X-Picanha",
    preco: 30.0,
    descricao: "Pão brioche, picanha, queijo cheddar, bacon, tomate, alface e molho especial.",
    imagem: "/items/x-picanha.jpg",
    destaque: "Picanha",
  },
] as const;

export const MOLHOS: readonly MolhoCatalogItem[] = [
  { id: "mostarda_mel", nome: "Molho Mostarda e Mel" },
  { id: "verde", nome: "Molho Verde" },
  { id: "barbecue", nome: "Molho Barbecue" },
  { id: "cheddar", nome: "Molho Cheddar" },
] as const;

export const ADICIONAIS: readonly AdicionalCatalogItem[] = [
  { id: "carne_artesanal", nome: "Carne Artesanal", preco: 8.0 },
  { id: "bacon", nome: "Bacon", preco: 5.0 },
  { id: "queijo_cheddar", nome: "Queijo Cheddar", preco: 4.0 },
  { id: "queijo_mussarela", nome: "Queijo Mussarela", preco: 4.0 },
  { id: "calabresa", nome: "Calabresa", preco: 3.0 },
  { id: "ovo", nome: "Ovo", preco: 2.0 },
  { id: "cebola_caramelizada", nome: "Cebola Caramelizada", preco: 3.0 },
  { id: "abacaxi", nome: "Abacaxi", preco: 4.0 },
] as const;

export const BEBIDAS: readonly BebidaCatalogItem[] = [
  {
    id: "coca_lata_310",
    nome: "Coca-Cola Lata",
    volume: "310ml",
    preco: 6.0,
    imagem: "/items/coca-lata-310.jpg",
  },
  {
    id: "coca_zero_lata_310",
    nome: "Coca-Cola Zero Lata",
    volume: "310ml",
    preco: 6.0,
    imagem: "/items/coca-zero-lata-310.jpg",
  },
  {
    id: "guarana_lata_310",
    nome: "Guaraná Antarctica Lata",
    volume: "310ml",
    preco: 6.0,
    imagem: "/items/guarana-lata-310.jpg",
  },
  {
    id: "guarana_zero_lata_310",
    nome: "Guaraná Antarctica Zero Lata",
    volume: "310ml",
    preco: 6.0,
    imagem: "/items/guarana-zero-lata-310.jpg",
  },
] as const;

const hamburguerMap = new Map(HAMBURGUERES.map((h) => [h.id, h]));
const molhoMap = new Map(MOLHOS.map((m) => [m.id, m]));
const adicionalMap = new Map(ADICIONAIS.map((a) => [a.id, a]));
const bebidaMap = new Map(BEBIDAS.map((b) => [b.id, b]));

export function getHamburguerById(id: string): HamburguerCatalogItem | undefined {
  return hamburguerMap.get(id);
}

export function getMolhoById(id: string): MolhoCatalogItem | undefined {
  return molhoMap.get(id);
}

export function getAdicionalById(id: string): AdicionalCatalogItem | undefined {
  return adicionalMap.get(id);
}

export function getBebidaById(id: string): BebidaCatalogItem | undefined {
  return bebidaMap.get(id);
}

export function formatBrl(valor: number): string {
  return `R$ ${valor.toFixed(2).replace(".", ",")}`;
}
