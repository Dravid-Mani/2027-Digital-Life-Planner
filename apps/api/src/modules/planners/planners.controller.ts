import { Body, Controller, Get, Put, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { UpsertPlannerReviewDto } from './planners.dto';
import { PlannersService } from './planners.service';

@ApiTags('Planners')
@Controller('planners')
export class PlannersController {
  constructor(private readonly plannersService: PlannersService) {}

  @Get('reviews')
  getReview(
    @CurrentUser('id') userId: string,
    @Query('scope') scope = 'MONTH',
    @Query('periodKey') periodKey?: string,
  ) {
    return this.plannersService.getReview(userId, scope, periodKey);
  }

  @Put('reviews')
  upsertReview(
    @CurrentUser('id') userId: string,
    @Body() dto: UpsertPlannerReviewDto,
  ) {
    return this.plannersService.upsertReview(userId, dto);
  }
}
