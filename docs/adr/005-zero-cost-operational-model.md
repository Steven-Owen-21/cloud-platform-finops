# ADR-005: Zero-Cost Operational Model

## Status

Accepted

## Date

2024-01-15

## Context

As a portfolio project, the platform must demonstrate enterprise-grade cloud patterns without incurring ongoing AWS costs. Traditional approaches — keeping environments running for demonstration — would cost £50-200/month, which is unacceptable for a project with no revenue. However, the platform must still be demonstrable to hiring managers with real AWS infrastructure on demand.

## Decision

We will implement a **zero-cost operational model** with three tiers:

1. **Local development (zero cost)** — Docker Compose with LocalStack emulates all AWS services locally. Terraform provisions against LocalStack for integration testing. DynamoDB Local provides the data layer. Grafana provides local observability. All development and testing happens here.

2. **CI/CD validation (zero cost)** — GitHub Actions (free for public repos) runs unit tests, property tests, security scanning, and LocalStack integration tests on every PR. No real AWS resources are provisioned during CI.

3. **On-demand demo (< £2 per session)** — A manually-triggered GitHub Actions workflow provisions the staging environment to real AWS, outputs URLs for demonstration, and destroys all resources afterwards. A 4-hour timeout safety net sends alerts if teardown hasn't occurred. Expected cost for a 2-hour demo session is under £2.

Key design constraints enabling this model:

- No persistent AWS resources between demo sessions
- All state is recreatable from code (Terraform state, DynamoDB seed data)
- NAT Instance (t3.micro) over NAT Gateway saves ~$30/month during demos
- Fargate Spot for non-production reduces compute costs by up to 70%
- Fresh Workload Account benefits from 12-month Free Tier eligibility

## Consequences

### Positive

- Zero ongoing AWS costs — project can exist indefinitely without spend
- Forces good IaC practices — everything must be provisionable from scratch
- Demonstrates cost-consciousness that FinOps roles specifically look for
- LocalStack enables rapid iteration without AWS API rate limits or costs
- Demo workflow proves the infrastructure actually works in real AWS

### Negative

- Demo setup takes up to 15 minutes (not instant)
- No persistent staging environment for continuous integration against real AWS
- LocalStack behaviour may diverge from real AWS in edge cases
- Seed data must be maintained alongside infrastructure code
- Risk of forgotten teardown (mitigated by 4-hour alert, but not auto-destroy)
