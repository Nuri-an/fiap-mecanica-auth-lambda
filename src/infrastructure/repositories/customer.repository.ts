import { Pool } from 'pg';
import { AuthCustomer } from '@domain/entities/auth-customer.entity';
import { DocumentType } from '@domain/value-objects/document.value-object';
import { CustomerRepositoryPort } from '@application/ports/customer.repository.port';
import { recordDbQueryLatency } from '@infrastructure/observability/metrics';
import { withXraySubsegment } from '@infrastructure/observability/tracing';

interface CustomerRow {
  id: string;
  name: string;
  document: string;
  documentType: 'CPF' | 'CNPJ';
  active: boolean;
}

export class CustomerRepository implements CustomerRepositoryPort {
  constructor(private readonly pool: Pool) {}

  async findByDocument(document: string): Promise<AuthCustomer | null> {
    const startTime = Date.now();

    try {
      const result = await withXraySubsegment('postgres.query', async () => {
        return this.pool.query<CustomerRow>(
          `
            SELECT id, name, document, "documentType", active
            FROM customers
            WHERE document = $1 AND "documentType" = 'CPF'
            LIMIT 1
          `,
          [document],
        );
      });

      if (result.rowCount === 0) return null;

      const row = result.rows[0];
      return new AuthCustomer({
        id: row.id,
        name: row.name,
        document: row.document,
        documentType: row.documentType as DocumentType,
        active: row.active,
      });
    } finally {
      await recordDbQueryLatency(Date.now() - startTime);
    }
  }
}
