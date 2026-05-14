import { Document, DocumentType } from '../value-objects/document.value-object';

export interface AuthCustomerProps {
  id: string;
  name: string;
  document: string;
  documentType: DocumentType;
  active: boolean;
}

export class AuthCustomer {
  private readonly id: string;
  private readonly name: string;
  private readonly document: Document;
  private readonly active: boolean;

  constructor(props: AuthCustomerProps) {
    this.id = props.id;
    this.name = props.name;
    this.document = new Document(props.document, props.documentType);
    this.active = props.active;

    this.validate();
  }

  private validate(): void {
    if (!this.id || this.id.trim().length === 0) {
      throw new Error('AuthCustomer must have an id');
    }
    if (!this.name || this.name.trim().length === 0) {
      throw new Error('AuthCustomer must have a name');
    }
  }

  public getId(): string {
    return this.id;
  }

  public getName(): string {
    return this.name;
  }

  public getDocument(): Document {
    return this.document;
  }

  public isActive(): boolean {
    return this.active;
  }

  public toJSON() {
    return {
      id: this.id,
      name: this.name,
      cpf: this.document.getValue(),
      cpfFormatted: this.document.getFormatted(),
      active: this.active,
    };
  }
}
