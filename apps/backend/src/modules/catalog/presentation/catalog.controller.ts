import { Controller, Get, NotFoundException, Param, ParseUUIDPipe } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { CatalogUseCases } from '../application/catalog.use-cases';
@ApiTags('Products')
@Controller('products')
export class CatalogController {
  constructor(private readonly catalog: CatalogUseCases) {}
  @Get()
  @ApiOperation({ summary: 'List active products and available units' })
  list() { return this.catalog.list(); }
  @Get(':id')
  @ApiOperation({ summary: 'Get a product by ID' })
  async get(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string) {
    const result = await this.catalog.get(id);
    if (!result.ok) throw new NotFoundException({ code: result.error, message: 'Product not found' });
    return result.value;
  }
  @Get(':id/stock')
  @ApiOperation({ summary: 'Get available inventory for a product' })
  async stock(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string) {
    const result = await this.catalog.get(id);
    if (!result.ok) throw new NotFoundException({ code: result.error, message: 'Product not found' });
    return { productId: id, availableStock: result.value.availableStock };
  }
}
