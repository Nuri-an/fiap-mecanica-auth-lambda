import { DomainException } from './domain.exception';

export class CustomerInactiveException extends DomainException {
  constructor(customerId: string) {
    super(`Customer (ID: ${customerId}) is inactive and cannot authenticate`);
    this.name = 'CustomerInactiveException';
  }
}
