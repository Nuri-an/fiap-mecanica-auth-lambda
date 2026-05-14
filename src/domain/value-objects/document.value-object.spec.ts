import { Document, DocumentType } from './document.value-object';
import { InvalidCpfException } from '@shared/exceptions/invalid-cpf.exception';

describe('Document (CPF)', () => {
  describe('valid CPF', () => {
    it('accepts a CPF with only digits', () => {
      const doc = new Document('12345678909', DocumentType.CPF);
      expect(doc.getValue()).toBe('12345678909');
      expect(doc.getType()).toBe(DocumentType.CPF);
    });

    it('strips formatting characters before validation', () => {
      const doc = new Document('123.456.789-09', DocumentType.CPF);
      expect(doc.getValue()).toBe('12345678909');
    });

    it('formats the CPF for display', () => {
      const doc = new Document('12345678909', DocumentType.CPF);
      expect(doc.getFormatted()).toBe('123.456.789-09');
    });
  });

  describe('invalid CPF', () => {
    it('rejects fewer than 11 digits', () => {
      expect(() => new Document('123', DocumentType.CPF)).toThrow(InvalidCpfException);
    });

    it('rejects more than 11 digits', () => {
      expect(() => new Document('123456789091', DocumentType.CPF)).toThrow(InvalidCpfException);
    });

    it('rejects repeated identical digits (e.g. 11111111111)', () => {
      expect(() => new Document('11111111111', DocumentType.CPF)).toThrow(InvalidCpfException);
    });

    it('rejects an invalid check digit', () => {
      expect(() => new Document('12345678900', DocumentType.CPF)).toThrow(InvalidCpfException);
    });

    it('rejects empty input', () => {
      expect(() => new Document('', DocumentType.CPF)).toThrow(InvalidCpfException);
    });

    it('rejects null-ish input gracefully', () => {
      expect(() => new Document(null as unknown as string, DocumentType.CPF)).toThrow(
        InvalidCpfException,
      );
    });

    it('rejects unsupported document type (CNPJ)', () => {
      expect(() => new Document('11222333000181', DocumentType.CNPJ)).toThrow(InvalidCpfException);
    });
  });
});
