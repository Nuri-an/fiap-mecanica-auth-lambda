import { AuthCustomer } from './auth-customer.entity';
import { DocumentType } from '../value-objects/document.value-object';
import { InvalidCpfException } from '@shared/exceptions/invalid-cpf.exception';

describe('AuthCustomer', () => {
  const baseProps = {
    id: '550e8400-e29b-41d4-a716-446655440000',
    name: 'John Doe',
    document: '12345678909',
    documentType: DocumentType.CPF,
    active: true,
  };

  it('constructs a valid AuthCustomer', () => {
    const customer = new AuthCustomer(baseProps);
    expect(customer.getId()).toBe(baseProps.id);
    expect(customer.getName()).toBe('John Doe');
    expect(customer.getDocument().getValue()).toBe('12345678909');
    expect(customer.isActive()).toBe(true);
  });

  it('exposes a JSON representation with formatted CPF', () => {
    const customer = new AuthCustomer(baseProps);
    expect(customer.toJSON()).toEqual({
      id: baseProps.id,
      name: 'John Doe',
      cpf: '12345678909',
      cpfFormatted: '123.456.789-09',
      active: true,
    });
  });

  it('rejects empty id', () => {
    expect(() => new AuthCustomer({ ...baseProps, id: '' })).toThrow();
  });

  it('rejects empty name', () => {
    expect(() => new AuthCustomer({ ...baseProps, name: '   ' })).toThrow();
  });

  it('propagates CPF validation errors from the value-object', () => {
    expect(() => new AuthCustomer({ ...baseProps, document: '111' })).toThrow(InvalidCpfException);
  });
});
