import type { ListingStatus, Rarity } from "../enums";

/** Crear un listado en el marketplace. */
export interface CreateListingDto {
  userStickerId: string;
  priceCoronas: number;
}

/** Listado tal como se muestra en el marketplace. */
export interface ListingDto {
  id: string;
  sellerId: string;
  sellerUsername: string;
  userStickerId: string;
  stickerId: string;
  name: string;
  imageUrl: string;
  number: number;
  rarity: Rarity;
  serialNumber: number;
  albumId: string;
  albumTitle: string;
  priceCoronas: number;
  status: ListingStatus;
  createdAt: string;
}

/** Resultado de una compra. */
export interface BuyResult {
  listingId: string;
  userStickerId: string;
  pricePaid: number;
  fee: number;
  coronasBalance: number; // balance del comprador tras pagar
}

/** Filtros de búsqueda del marketplace. */
export interface MarketplaceFilters {
  albumId?: string;
  rarity?: Rarity;
  minPrice?: number;
  maxPrice?: number;
}
