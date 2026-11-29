import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsEmail, IsInt, IsString, IsUUID, Matches, Max, MaxLength, Min, MinLength } from 'class-validator';
export class CreateCheckoutDto { @ApiProperty() @IsUUID('4') productId!: string; }
export class SummaryDto {
  @ApiProperty() @IsString() @MinLength(2) @MaxLength(100) name!: string;
  @ApiProperty() @IsEmail() @MaxLength(160) email!: string;
  @ApiProperty() @Matches(/^\+?[0-9]{7,15}$/) phone!: string;
  @ApiProperty() @IsString() @MinLength(5) @MaxLength(200) address!: string;
  @ApiProperty() @IsString() @MinLength(2) @MaxLength(80) city!: string;
  @ApiProperty() @IsString() @MinLength(2) @MaxLength(80) department!: string;
}
export class PayDto {
  @ApiProperty() @IsString() @MinLength(8) @MaxLength(512) cardToken!: string;
  @ApiProperty() @IsInt() @Min(1) @Max(36) installments!: number;
  @ApiProperty() @IsInt() @Min(1) @Max(2147483647) expectedTotalCents!: number;
  @ApiProperty() @IsUUID('4') idempotencyKey!: string;
  @ApiProperty() @IsString() @MinLength(10) @MaxLength(4096) acceptanceToken!: string;
  @ApiProperty() @IsString() @MinLength(10) @MaxLength(4096) personalAuthToken!: string;
  @ApiProperty() @IsBoolean() acceptedTerms!: boolean;
  @ApiProperty() @IsBoolean() acceptedPersonalData!: boolean;
}
