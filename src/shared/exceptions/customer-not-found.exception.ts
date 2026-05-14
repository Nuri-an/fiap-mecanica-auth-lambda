import { DomainException } from './domain.exception';

export class CustomerNotFoundException extends DomainException {
  constructor(cpf: string) {
    super(`Customer with CPF "${cpf}" was not found`);
    this.name = 'CustomerNotFoundException';
  }
}
