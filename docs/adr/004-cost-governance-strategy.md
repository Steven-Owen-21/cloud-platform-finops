# ADR-004: Cost Governance Strategy

## Status

Accepted

## Date

2024-01-15

## Context

The platform must demonstrate FinOps principles through automated cost governance. As a portfolio project, it needs to show understanding of cost management at enterprise scale while maintaining zero ongoing costs when not actively demonstrating. The governance approach must balance automation with safety, preventing accidental spend while allowing controlled demo deployments.

## Decision

We will implement a **multi-layered automated cost governance strategy** comprising:

1. **AWS Budgets** with alert thresholds at 50%, 80%, and 100% of a configurable monthly limit — providing early warning of cost accumulation
2. **AWS Cost Anomaly Detection** — using ML-based monitoring to identify unexpected spending patterns that threshold-based alerts might miss
3. **Remediation Lambda** — automatically scaling non-production ECS services to zero outside business hours (before 08:00, after 18:00 UTC Mon-Fri, and weekends)
4. **Orphaned Resource Scanner** — daily Lambda execution identifying unattached EBS volumes, unused Elastic IPs, and idle load balancers with cost estimates
5. **Cost Report Generator** — monthly aggregated reports delivered via email and Slack broken down by environment and service
6. **Tag enforcement** — AWS Config rules requiring environment, project, owner, and cost-centre tags on all resources to enable accurate cost allocation

## Consequences

### Positive

- Multiple detection layers ensure no cost issue goes unnoticed
- Automated remediation reduces human intervention for routine cost savings
- Tag enforcement enables accurate cost attribution across environments
- Scanner identifies resource drift that manual reviews often miss
- Monthly reports provide historical trend visibility
- All governance components are defined as code (Terraform) and testable locally

### Negative

- Lambda execution costs (negligible at this scale but non-zero)
- Complexity in EventBridge scheduling and IAM permissions for governance Lambdas
- False positives possible from anomaly detection on variable workloads
- Remediation Lambda requires careful testing to avoid scaling production services
- Business hours definition (UTC) may not align with all use cases
