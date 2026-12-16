import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsArray, IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

export class UpsertPlannerReviewDto {
  @ApiProperty({ enum: ['YEAR', 'MONTH', 'WEEK'] })
  @IsString()
  @IsIn(['YEAR', 'MONTH', 'WEEK'])
  scopeType!: 'YEAR' | 'MONTH' | 'WEEK';

  @ApiProperty({ example: '2027-01' })
  @IsString()
  @MaxLength(16)
  periodKey!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  focusStatement?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  reflectionText?: string | null;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  objectives?: unknown[];

  @ApiPropertyOptional({ type: [Object] })
  @IsOptional()
  @IsArray()
  travelPlans?: unknown[];
}
