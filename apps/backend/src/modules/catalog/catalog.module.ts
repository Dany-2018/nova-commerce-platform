import { Module } from '@nestjs/common';
import { PrismaService } from '../../shared/infrastructure/prisma.service';
import { PRODUCT_REPOSITORY, ProductRepository } from './domain/product.repository';
import { PrismaProductRepository } from './infrastructure/prisma-product.repository';
import { CatalogUseCases } from './application/catalog.use-cases';
import { CatalogController } from './presentation/catalog.controller';
@Module({
  controllers: [CatalogController],
  providers: [PrismaService, { provide: PRODUCT_REPOSITORY, useClass: PrismaProductRepository },
    { provide: CatalogUseCases, useFactory: (repository: ProductRepository) => new CatalogUseCases(repository), inject: [PRODUCT_REPOSITORY] }],
  exports: [PrismaService, PRODUCT_REPOSITORY],
})
export class CatalogModule {}
