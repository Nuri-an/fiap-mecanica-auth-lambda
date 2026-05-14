import { Pool } from 'pg';
import { CustomerRepository } from './customer.repository';

describe('CustomerRepository', () => {
  let pool: jest.Mocked<Pool>;
  let repository: CustomerRepository;

  beforeEach(() => {
    pool = { query: jest.fn() } as unknown as jest.Mocked<Pool>;
    repository = new CustomerRepository(pool);
  });

  it('returns null when no customer matches', async () => {
    (pool.query as jest.Mock).mockResolvedValue({ rowCount: 0, rows: [] });
    const result = await repository.findByDocument('12345678909');
    expect(result).toBeNull();
  });

  it('maps a row into an AuthCustomer entity', async () => {
    (pool.query as jest.Mock).mockResolvedValue({
      rowCount: 1,
      rows: [
        {
          id: 'cust-1',
          name: 'Jane Doe',
          document: '12345678909',
          documentType: 'CPF',
          active: true,
        },
      ],
    });

    const result = await repository.findByDocument('12345678909');

    expect(result).not.toBeNull();
    expect(result!.getId()).toBe('cust-1');
    expect(result!.getName()).toBe('Jane Doe');
    expect(result!.getDocument().getValue()).toBe('12345678909');
    expect(result!.isActive()).toBe(true);
  });

  it('only matches CPF document type (filters out CNPJ)', async () => {
    (pool.query as jest.Mock).mockResolvedValue({ rowCount: 0, rows: [] });
    await repository.findByDocument('12345678909');
    const sql = (pool.query as jest.Mock).mock.calls[0][0] as string;
    expect(sql).toMatch(/documentType.+=.+'CPF'/i);
  });
});
