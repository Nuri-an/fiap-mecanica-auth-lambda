# ER diagram (auth scope)

```mermaid
erDiagram
  CUSTOMERS {
    UUID id PK
    STRING name
    STRING document
    STRING documentType
    BOOLEAN active
  }
```

The auth Lambda only relies on the `customers` table fields above to locate active CPF records.
