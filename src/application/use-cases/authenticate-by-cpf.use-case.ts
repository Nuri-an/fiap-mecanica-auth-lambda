import { AuthCustomer } from '@domain/entities/auth-customer.entity';
import { Document, DocumentType } from '@domain/value-objects/document.value-object';
import { CustomerRepositoryPort } from '@application/ports/customer.repository.port';
import { TokenSignerPort } from '@application/ports/token-signer.port';
import { CustomerNotFoundException } from '@shared/exceptions/customer-not-found.exception';
import { CustomerInactiveException } from '@shared/exceptions/customer-inactive.exception';

export interface AuthenticateByCpfInput {
  cpf: string;
}

export interface AuthenticateByCpfOutput {
  accessToken: string;
  expiresIn: number;
  customer: {
    id: string;
    name: string;
    cpf: string;
  };
}

export class AuthenticateByCpfUseCase {
  constructor(
    private readonly customerRepository: CustomerRepositoryPort,
    private readonly tokenSigner: TokenSignerPort,
  ) {}

  async execute(input: AuthenticateByCpfInput): Promise<AuthenticateByCpfOutput> {
    const document = new Document(input.cpf, DocumentType.CPF);

    const customer = await this.customerRepository.findByDocument(document.getValue());

    if (!customer) {
      throw new CustomerNotFoundException(document.getFormatted());
    }

    if (!customer.isActive()) {
      throw new CustomerInactiveException(customer.getId());
    }

    const signed = await this.tokenSigner.sign({
      sub: customer.getId(),
      cpf: customer.getDocument().getValue(),
      name: customer.getName(),
    });

    return {
      accessToken: signed.accessToken,
      expiresIn: signed.expiresIn,
      customer: this.toCustomerView(customer),
    };
  }

  private toCustomerView(customer: AuthCustomer) {
    return {
      id: customer.getId(),
      name: customer.getName(),
      cpf: customer.getDocument().getValue(),
    };
  }
}
