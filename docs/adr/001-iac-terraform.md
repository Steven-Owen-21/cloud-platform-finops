# ADR-001: Infrastructure as Code Tooling — Terraform

## Status

Accepted

## Date

2024-01-15

## Context

The platform requires an Infrastructure as Code tool to provision and manage AWS resources across multiple environments and accounts. The primary candidates are:

- **Terraform** — HashiCorp's open-source IaC tool with HCL syntax, broad provider ecosystem, and state management
- **AWS CDK** — AWS's imperative IaC framework using TypeScript/Python to synthesise CloudFormation
- **AWS CloudFormation** — AWS-native declarative IaC with JSON/YAML templates

Key considerations include industry adoption, portability, hiring relevance for Cloud Engineer roles (£35-55K), and suitability for demonstrating multi-account, multi-environment patterns.

## Decision

We will use **Terraform** as the sole IaC tool for all infrastructure provisioning.

Rationale:

1. **Industry demand** — Terraform appears in the majority of Cloud Engineer and DevOps job listings in the UK market. Demonstrating Terraform proficiency directly maps to hiring requirements.
2. **Cloud-agnostic patterns** — Terraform's provider model demonstrates understanding of multi-cloud portability, even when targeting a single provider.
3. **State management** — Remote state with S3 backend and DynamoDB locking demonstrates production-grade operational patterns (locking, drift detection, import).
4. **Module ecosystem** — Terraform's module system maps cleanly to the project's multi-module architecture (network, compute, security, governance).
5. **Workspace/environment isolation** — Terraform workspaces with separate tfvars files provide simple environment separation without additional tooling like Terragrunt.
6. **Dry-run capability** — `terraform plan` provides a clear preview of changes, valuable for CI/CD pipeline PR comments.

## Consequences

### Positive

- Direct alignment with job market requirements
- Rich ecosystem of community modules and documentation
- Clear separation between infrastructure definition and execution
- Built-in support for multi-account patterns via provider aliases and assume_role
- Straightforward local validation with `terraform validate` and `terraform plan`

### Negative

- HCL is a domain-specific language with a learning curve for new contributors
- State file management adds operational complexity (backend config, locking)
- No native integration with AWS-specific constructs (CDK L2/L3 patterns)
- Requires explicit provider version pinning to avoid breaking changes
