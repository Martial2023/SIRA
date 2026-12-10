import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { Public } from '../auth/decorateurs';
import { PrismaService } from '../prisma/prisma.service';

@ApiTags('Santé du service')
@Public()
@SkipThrottle()
@Controller('sante')
export class SanteController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async sante() {
    await this.prisma.$queryRaw`SELECT 1`;
    return { statut: 'ok', base: 'ok' };
  }
}
