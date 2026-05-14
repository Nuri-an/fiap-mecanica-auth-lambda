import { DomainException } from './domain.exception';

export class InvalidCpfException extends DomainException {
  constructor(reason: string) {
    super(`Invalid CPF: ${reason}`);
    this.name = 'InvalidCpfException';
  }
}
