import { ConflictException } from '@nestjs/common';
import { ApplicationFacade } from './application.facade';
import { ApplicationService } from './application.service';

describe('ApplicationFacade.sendInvoice', () => {
  const NOT_PENDING =
    'Nota Fiscal localizada, porém apenas notas pendentes ou rejeitadas podem ser enviadas';
  let service: ApplicationService;
  let facade: ApplicationFacade;

  beforeEach(() => {
    jest.spyOn(console, 'log').mockImplementation(() => {});
    service = new ApplicationService();
    facade = new ApplicationFacade(service, undefined);
  });

  afterEach(() => jest.restoreAllMocks());

  it('answers 409 when Tiny says the invoice is no longer pending', async () => {
    jest.spyOn(service, 'sendARequest').mockRejectedValue(new Error(NOT_PENDING));

    const call = facade.sendInvoice('key', 123, 'N');

    await expect(call).rejects.toBeInstanceOf(ConflictException);
    await expect(call).rejects.toThrow(NOT_PENDING);
  });

  it('keeps other Tiny errors as plain errors (HTTP 500)', async () => {
    const message =
      'A nota fiscal não foi enviada, pois contêm erros O campo "Bairro" não foi preenchido ou está inválido.';
    jest.spyOn(service, 'sendARequest').mockRejectedValue(new Error(message));

    const call = facade.sendInvoice('key', 123, 'N');

    await expect(call).rejects.not.toBeInstanceOf(ConflictException);
    await expect(call).rejects.toThrow(message);
  });

  it('returns the Tiny response when sending works', async () => {
    jest
      .spyOn(service, 'sendARequest')
      .mockResolvedValue({ data: { retorno: { status: 'OK' } } } as never);

    await expect(facade.sendInvoice('key', 123, 'N')).resolves.toEqual({
      retorno: { status: 'OK' },
    });
  });
});
