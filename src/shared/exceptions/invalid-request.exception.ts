import { DomainException } from './domain.exception';

export class InvalidRequestException extends DomainException {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidRequestException';
  }
}
