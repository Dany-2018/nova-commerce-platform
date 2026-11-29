import { ProductView } from './product';
export const PRODUCT_REPOSITORY = Symbol('PRODUCT_REPOSITORY');
export interface ProductRepository {
  list(): Promise<ProductView[]>;
  findById(id: string): Promise<ProductView | null>;
}
