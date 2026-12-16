import { INestApplication, ValidationPipe } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

describe('API Security & Routing Integration (Mocked DB)', () => {
  let app: INestApplication;
  let jwtService: JwtService;

  const mockPrisma = {
    $connect: jest.fn(),
    $disconnect: jest.fn(),
    task: {
      findFirst: jest.fn().mockResolvedValue(null),
      findMany: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(0),
    },
  };

  beforeAll(async () => {
    process.env.SKIP_DB_CONNECT = 'true';
    process.env.JWT_ACCESS_SECRET = 'test-access-secret-32-chars-minimum!!';
    process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-32-chars-minimum!';
    process.env.FRONTEND_ORIGIN = 'http://localhost:5173';

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(mockPrisma)
      .compile();

    app = moduleRef.createNestApplication();
    app.use(cookieParser());
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();

    jwtService = moduleRef.get(JwtService);
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /api/v1/health is public and returns 200 OK', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/health').expect(200);
    expect(res.body.status).toBe('ok');
  });

  it('GET /api/v1/tasks without auth cookie returns 401 Unauthorized', async () => {
    await request(app.getHttpServer()).get('/api/v1/tasks').expect(401);
  });

  it('GET /api/v1/tasks/:id returns 404 when record is missing or owned by another user', async () => {
    const token = await jwtService.signAsync(
      { sub: '11111111-1111-4111-8111-111111111111', email: 'u1@example.com' },
      { secret: process.env.JWT_ACCESS_SECRET, expiresIn: '15m' },
    );

    await request(app.getHttpServer())
      .get('/api/v1/tasks/22222222-2222-4222-8222-222222222222')
      .set('Cookie', [`access_token=${token}`])
      .expect(404);
  });

  it('POST /api/v1/finance/transactions rejects non-positive amount with 400', async () => {
    const token = await jwtService.signAsync(
      { sub: '11111111-1111-4111-8111-111111111111', email: 'u1@example.com' },
      { secret: process.env.JWT_ACCESS_SECRET, expiresIn: '15m' },
    );

    await request(app.getHttpServer())
      .post('/api/v1/finance/transactions')
      .set('Origin', 'http://localhost:5173')
      .set('Cookie', [`access_token=${token}`, 'csrf_token=abc'])
      .set('x-csrf-token', 'abc')
      .send({
        accountId: '22222222-2222-4222-8222-222222222222',
        type: 'EXPENSE',
        category: 'Food',
        amount: -50,
        transactionDate: '2027-01-15',
      })
      .expect(400);
  });
});
