import { Type } from 'class-transformer';
import {
  IsNumber,
  IsPositive,
  IsString,
  Length,
  MinLength,
} from 'class-validator';

/** Body for POST /transfers (Idempotency-Key travels as HTTP header). */
export class CreateTransferDto {
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  amount!: number;

  @IsString()
  @Length(3, 16)
  currency!: string;

  @IsString()
  @MinLength(1)
  fromAccount!: string;

  @IsString()
  @MinLength(1)
  toAccount!: string;
}
