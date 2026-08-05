# ADR-003: CI/CD Platform — GitHub Actions

## Status

Accepted

## Date

2024-01-15

## Context

The platform requires a CI/CD solution to automate testing, security scanning, and deployment across multiple environments. The primary candidates are:

- **GitHub Actions** — GitHub-native CI/CD with YAML workflow definitions and generous free tier
- **Jenkins** — Self-hosted automation server with extensive plugin ecosystem
- **GitLab CI** — GitLab-native CI/CD with YAML pipeline definitions
- **AWS CodePipeline/CodeBuild** — AWS-native CI/CD services

Key considerations include cost (zero ongoing spend), ease of demonstration, OIDC integration with AWS, and visibility for portfolio reviewers.

## Decision

We will use **GitHub Actions** as the CI/CD platform.

Rationale:

1. **Zero cost** — Public repositories receive unlimited free GitHub Actions minutes. This directly supports our zero-cost operational model.
2. **Visibility** — Hiring managers reviewing the GitHub repository can immediately see workflow definitions, run history, and PR checks without accessing external systems.
3. **OIDC federation** — Native support for OpenID Connect federation with AWS eliminates the need for stored access keys, demonstrating modern zero-trust CI/CD patterns.
4. **Workflow dispatch** — Manual trigger support (`workflow_dispatch`) enables the one-command demo deployment workflow without additional tooling.
5. **Marketplace ecosystem** — Pre-built actions for Terraform, Docker, tfsec, Trivy, and Slack notifications reduce boilerplate configuration.
6. **Industry relevance** — GitHub Actions is widely adopted and frequently listed in Cloud Engineer job requirements.

## Consequences

### Positive

- No infrastructure to manage or pay for
- Workflows are version-controlled alongside application code
- Native integration with pull request checks and status reporting
- Environment protection rules provide manual approval gates for production
- Concurrent job execution across multiple runners
- Built-in secrets management for sensitive configuration

### Negative

- Vendor lock-in to GitHub platform (workflows not portable to other CI systems)
- Limited debugging capabilities compared to local Jenkins builds
- Runner environment is ephemeral — no persistent caching without explicit configuration
- Rate limits on API calls may affect complex workflows with many steps
- Self-hosted runners would be needed for private network access (not applicable here)
