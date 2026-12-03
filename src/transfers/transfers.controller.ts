import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { CreateTransferDto } from './dto/create-transfer.dto';
import { Transfer } from './transfer.entity';
import { TransfersService } from './transfers.service';

/**
 * Thin HTTP adapter: validate header/DTO, delegate to TransfersService.
 */
@Controller('transfers')
export class TransfersController {
  constructor(private readonly transfersService: TransfersService) {}

  /**
   * UC1 — create transfer. Requires `Idempotency-Key` header.
   */
  @Post()
  @HttpCode(HttpStatus.CREATED)
  create(
    @Body() dto: CreateTransferDto,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
  ): Promise<Transfer> {
    return this.transfersService.create(dto, idempotencyKey);
  }

  /**
   * UC2 — fetch transfer by id (accepted | processing | settled | failed).
   */
  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string): Promise<Transfer> {
    return this.transfersService.findById(id);
  }
}
