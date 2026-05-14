import { InvalidCpfException } from '@shared/exceptions/invalid-cpf.exception';

export enum DocumentType {
  CPF = 'CPF',
  CNPJ = 'CNPJ',
}

export class Document {
  private readonly value: string;
  private readonly type: DocumentType;

  constructor(value: string, type: DocumentType) {
    this.value = this.sanitize(value);
    this.type = type;
    this.validate();
  }

  private sanitize(value: string): string {
    return (value ?? '').replace(/\D/g, '');
  }

  private validate(): void {
    if (this.type === DocumentType.CPF) {
      this.validateCPF();
    } else {
      throw new InvalidCpfException(`unsupported document type "${this.type}"`);
    }
  }

  private validateCPF(): void {
    if (this.value.length !== 11) {
      throw new InvalidCpfException('CPF must have 11 digits');
    }

    if (/^(\d)\1{10}$/.test(this.value)) {
      throw new InvalidCpfException('CPF cannot have all identical digits');
    }

    let sum = 0;
    let remainder: number;

    for (let i = 1; i <= 9; i++) {
      sum += parseInt(this.value.substring(i - 1, i)) * (11 - i);
    }

    remainder = (sum * 10) % 11;
    if (remainder === 10 || remainder === 11) remainder = 0;
    if (remainder !== parseInt(this.value.substring(9, 10))) {
      throw new InvalidCpfException('CPF check digit (1) does not match');
    }

    sum = 0;
    for (let i = 1; i <= 10; i++) {
      sum += parseInt(this.value.substring(i - 1, i)) * (12 - i);
    }

    remainder = (sum * 10) % 11;
    if (remainder === 10 || remainder === 11) remainder = 0;
    if (remainder !== parseInt(this.value.substring(10, 11))) {
      throw new InvalidCpfException('CPF check digit (2) does not match');
    }
  }

  public getValue(): string {
    return this.value;
  }

  public getType(): DocumentType {
    return this.type;
  }

  public getFormatted(): string {
    return this.value.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
  }
}
