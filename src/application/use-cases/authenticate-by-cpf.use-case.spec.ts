import { AuthenticateByCpfUseCase } from './authenticate-by-cpf.use-case';
import { AuthCustomer, AuthCustomerProps } from '@domain/entities/auth-customer.entity';
import { DocumentType } from '@domain/value-objects/document.value-object';
import { CustomerRepositoryPort } from '@application/ports/customer.repository.port';
import { TokenSignerPort } from '@application/ports/token-signer.port';
import { InvalidCpfException } from '@shared/exceptions/invalid-cpf.exception';
import { CustomerNotFoundException } from '@shared/exceptions/customer-not-found.exception';
import { CustomerInactiveException } from '@shared/exceptions/customer-inactive.exception';

describe('AuthenticateByCpfUseCase', () => {
  let useCase: AuthenticateByCpfUseCase;
  let customerRepository: jest.Mocked<CustomerRepositoryPort>;
  let tokenSigner: jest.Mocked<TokenSignerPort>;

  const buildCustomer = (overrides: Partial<AuthCustomerProps> = {}) => {
    return new AuthCustomer({
      id: '550e8400-e29b-41d4-a716-446655440000',
      name: 'John Doe',
      document: '12345678909',
      documentType: DocumentType.CPF,
      active: true,
      ...overrides,
    });
  };

  beforeEach(() => {
    customerRepository = { findByDocument: jest.fn() };
    tokenSigner = {
      sign: jest.fn().mockResolvedValue({ accessToken: 'jwt-token', expiresIn: 600 }),
    };
    useCase = new AuthenticateByCpfUseCase(customerRepository, tokenSigner);
  });

  afterEach(() => jest.clearAllMocks());

  it('authenticates an active customer and returns a signed token', async () => {
    const customer = buildCustomer();
    customerRepository.findByDocument.mockResolvedValue(customer);

    const result = await useCase.execute({ cpf: '123.456.789-09' });

    expect(customerRepository.findByDocument).toHaveBeenCalledWith('12345678909');
    expect(tokenSigner.sign).toHaveBeenCalledWith({
      sub: customer.getId(),
      cpf: '12345678909',
      name: 'John Doe',
    });
    expect(result).toEqual({
      accessToken: 'jwt-token',
      expiresIn: 600,
      customer: {
        id: customer.getId(),
        name: 'John Doe',
        cpf: '12345678909',
      },
    });
  });

  it('rejects an invalid CPF before hitting the repository', async () => {
    await expect(useCase.execute({ cpf: '111' })).rejects.toThrow(InvalidCpfException);
    expect(customerRepository.findByDocument).not.toHaveBeenCalled();
    expect(tokenSigner.sign).not.toHaveBeenCalled();
  });

  it('throws CustomerNotFoundException when no customer matches', async () => {
    customerRepository.findByDocument.mockResolvedValue(null);

    await expect(useCase.execute({ cpf: '12345678909' })).rejects.toThrow(
      CustomerNotFoundException,
    );
    expect(tokenSigner.sign).not.toHaveBeenCalled();
  });

  it('throws CustomerInactiveException when the customer is deactivated', async () => {
    customerRepository.findByDocument.mockResolvedValue(buildCustomer({ active: false }));

    await expect(useCase.execute({ cpf: '12345678909' })).rejects.toThrow(
      CustomerInactiveException,
    );
    expect(tokenSigner.sign).not.toHaveBeenCalled();
  });
});
