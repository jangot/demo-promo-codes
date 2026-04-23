import { Test, TestingModule } from '@nestjs/testing';
import { ActivationsController } from './activations.controller';
import { ActivationsService } from './activations.service';

const mockActivationsService = {
  create: jest.fn(),
};

describe('ActivationsController', () => {
  let controller: ActivationsController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ActivationsController],
      providers: [
        { provide: ActivationsService, useValue: mockActivationsService },
      ],
    }).compile();

    controller = module.get<ActivationsController>(ActivationsController);
    jest.clearAllMocks();
  });

  it('delegates creation to service', async () => {
    const dto = { code: 'SPRING', email: 'user@test.dev' };
    const activation = {
      id: 1,
      promoCodeId: 10,
      email: 'user@test.dev',
      createdAt: new Date(),
    };
    mockActivationsService.create.mockResolvedValue(activation);

    await expect(controller.create(dto)).resolves.toEqual({
      data: {
        ...activation,
        createdAt: activation.createdAt.toISOString(),
      },
    });
    expect(mockActivationsService.create).toHaveBeenCalledWith(dto);
  });
});
