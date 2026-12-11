import { Controller, Get, HttpException, HttpStatus } from '@nestjs/common';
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
    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch {
      // Jamais de faux « ok » : le service répond, mais la base ne répond pas.
      throw new HttpException({ statusCode: 503, code: 'BASE_INJOIGNABLE', statut: 'degrade', base: 'injoignable', message: 'La base de données ne répond pas.' }, HttpStatus.SERVICE_UNAVAILABLE);
    }
    return { statut: 'ok', base: 'ok' };
  }
}
