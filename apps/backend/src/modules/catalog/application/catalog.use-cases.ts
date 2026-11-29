import { ProductRepository } from '../domain/product.repository';
import { ProductView } from '../domain/product';
import { failure, Result, success } from '../../../shared/domain/result';
export class CatalogUseCases {
  constructor(private readonly products: ProductRepository) {}
  list(): Promise<ProductView[]> { return this.products.list(); }
  async get(id: string): Promise<Result<ProductView, 'PRODUCT_NOT_FOUND'>> {
    const product = await this.products.findById(id);
    return product ? success(product) : failure('PRODUCT_NOT_FOUND');
  }
}
