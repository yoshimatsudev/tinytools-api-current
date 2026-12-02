import {
  ConflictException,
  UnprocessableEntityException,
} from '@nestjs/common';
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

  it('answers 422 with a clean reason when Tiny refuses the invoice data', async () => {
    jest
      .spyOn(service, 'sendARequest')
      .mockRejectedValue(
        new Error(
          "A nota fiscal não foi enviada, pois contêm erros <strong>Item 11</strong> - Campo 'vUnCom': [ 'pattern'] O valor '-0.02'",
        ),
      );

    const call = facade.sendInvoice('key', 123, 'N');

    await expect(call).rejects.toBeInstanceOf(UnprocessableEntityException);
    await expect(call).rejects.toThrow(
      "A nota fiscal não foi enviada, pois contêm erros Item 11 - Campo 'vUnCom': [ 'pattern'] O valor '-0.02'",
    );
  });

  it('answers 422 for a missing address field too', async () => {
    const message =
      'A nota fiscal não foi enviada, pois contêm erros O campo "Bairro" não foi preenchido ou está inválido.';
    jest.spyOn(service, 'sendARequest').mockRejectedValue(new Error(message));

    await expect(facade.sendInvoice('key', 123, 'N')).rejects.toThrow(
      new UnprocessableEntityException(message),
    );
  });

  it('keeps other Tiny errors as plain errors (HTTP 500)', async () => {
    const message = 'Serviço da SEFAZ indisponível no momento';
    jest.spyOn(service, 'sendARequest').mockRejectedValue(new Error(message));

    const call = facade.sendInvoice('key', 123, 'N');

    await expect(call).rejects.not.toBeInstanceOf(ConflictException);
    await expect(call).rejects.not.toBeInstanceOf(UnprocessableEntityException);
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
