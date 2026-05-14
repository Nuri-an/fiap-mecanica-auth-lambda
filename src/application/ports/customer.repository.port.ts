import { AuthCustomer } from '@domain/entities/auth-customer.entity';

export abstract class CustomerRepositoryPort {
  abstract findByDocument(document: string): Promise<AuthCustomer | null>;
}
