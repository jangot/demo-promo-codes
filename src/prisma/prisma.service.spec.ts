import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from './prisma.service';

jest.mock('@prisma/adapter-pg', () => ({
  PrismaPg: jest.fn().mockImplementation(() => ({
    adapterName: '@prisma/adapter-pg',
    provider: 'postgres',
  })),
}));

describe('PrismaService', () => {
  let service: PrismaService;
  let configService: { getOrThrow: jest.Mock };

  beforeEach(async () => {
    configService = {
      getOrThrow: jest
        .fn()
        .mockReturnValue('postgresql://user:pass@localhost:5432/test'),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PrismaService,
        {
          provide: ConfigService,
          useValue: configService,
        },
      ],
    }).compile();

    service = module.get<PrismaService>(PrismaService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
    expect(configService.getOrThrow).toHaveBeenCalledWith('DATABASE_URL');
  });

  it('onModuleInit — calls $connect', async () => {
    const connectSpy = jest
      .spyOn(service, '$connect')
      .mockResolvedValueOnce(undefined);
    await service.onModuleInit();
    expect(connectSpy).toHaveBeenCalledTimes(1);
  });

  it('onModuleDestroy — calls $disconnect', async () => {
    const disconnectSpy = jest
      .spyOn(service, '$disconnect')
      .mockResolvedValueOnce(undefined);
    await service.onModuleDestroy();
    expect(disconnectSpy).toHaveBeenCalledTimes(1);
  });

  it('throws on startup without DATABASE_URL', async () => {
    const error = new Error('Configuration key "DATABASE_URL" does not exist');
    const failingConfigService = {
      getOrThrow: jest.fn().mockImplementation(() => {
        throw error;
      }),
    };

    await expect(
      Test.createTestingModule({
        providers: [
          PrismaService,
          {
            provide: ConfigService,
            useValue: failingConfigService,
          },
        ],
      }).compile(),
    ).rejects.toThrow('DATABASE_URL');
  });
});
