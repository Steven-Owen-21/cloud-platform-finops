# ADR-002: Container Orchestration — ECS Fargate over EKS

## Status

Accepted

## Date

2024-01-15

## Context

The platform requires a container orchestration service to run the FinOps Dashboard API. The primary candidates are:

- **ECS Fargate** — AWS-managed serverless container runtime with no cluster management overhead
- **EKS (Elastic Kubernetes Service)** — AWS-managed Kubernetes with full k8s API compatibility
- **ECS on EC2** — ECS with self-managed EC2 instances as capacity

Key considerations include operational complexity, cost (especially for a portfolio project with zero-cost goals), demonstration value, and alignment with the project's FinOps principles.

## Decision

We will use **ECS Fargate** for container orchestration.

Rationale:

1. **Cost alignment** — Fargate has no idle cluster costs. EKS charges $0.10/hour (~$73/month) for the control plane alone, which contradicts our zero-cost operational model.
2. **Operational simplicity** — No node management, patching, or capacity planning. The platform focuses on demonstrating DevOps breadth, not deep Kubernetes expertise.
3. **Fargate Spot** — Non-production environments use Fargate Spot capacity, demonstrating cost-awareness with up to 70% savings over standard Fargate pricing.
4. **Sufficient demonstration value** — ECS Fargate demonstrates container orchestration, auto-scaling, rolling deployments, health checks, and service discovery — all relevant to Cloud Engineer roles.
5. **Fast demo provisioning** — ECS services start in seconds versus minutes for EKS cluster provisioning, supporting the 15-minute demo deployment target.
6. **Integration with AWS ecosystem** — Native integration with ALB, CloudWatch, X-Ray, and Secrets Manager without additional tooling (no service mesh or ingress controllers required).

## Consequences

### Positive

- Zero idle costs when services are scaled to zero (off-hours remediation)
- Simpler Terraform modules with fewer moving parts
- Faster provisioning supports rapid demo setup and teardown
- Fargate Spot demonstrates cost optimisation without availability risk in non-prod
- Lower barrier for hiring managers to understand the architecture

### Negative

- Does not demonstrate Kubernetes knowledge (increasingly requested in senior roles)
- Limited scheduling flexibility compared to k8s (no DaemonSets, StatefulSets, CronJobs)
- Vendor lock-in to AWS container runtime
- Less portable if migrating to another cloud provider in future
