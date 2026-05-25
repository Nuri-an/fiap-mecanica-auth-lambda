# ADR 0001: Observability stack for Auth Lambda

**Date:** 2026-05-23  
**Status:** Accepted

## Context
The auth Lambda must provide tracing, metrics, and dashboards with minimal operational overhead and tight AWS integration. The broader project already relies on AWS services (API Gateway, Lambda, RDS, Secrets Manager).

## Decision
Use **AWS X-Ray** for tracing and **CloudWatch EMF** for custom metrics and dashboards.

## Consequences
- Tracing is enabled via Lambda active tracing and subsegments for external calls.
- Custom metrics are emitted via EMF and visualized in a CloudWatch dashboard.
- The stack avoids third-party agents and keeps infrastructure within AWS.
