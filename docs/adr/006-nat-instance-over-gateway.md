# ADR-006: NAT Instance over NAT Gateway

## Status

Accepted

## Date

2024-01-15

## Context

The platform's VPC architecture requires private subnets for compute resources (ECS Fargate tasks) to have outbound internet access for pulling container images, accessing AWS APIs, and sending notifications. The standard AWS approaches for enabling this are:

- **NAT Gateway** — AWS-managed, highly available NAT service at $0.045/hour (~$32/month) plus data processing charges
- **NAT Instance** — Self-managed EC2 instance (t3.micro) configured for NAT at $0.0104/hour (~$7.50/month), Free Tier eligible on the Workload Account
- **VPC Endpoints** — Private connectivity to specific AWS services without NAT (supplements but doesn't replace general internet access)

Key considerations include cost (critical for our zero-cost operational model), availability requirements (portfolio project, not production SLA), operational complexity, and demonstration of cost-awareness.

## Decision

We will use a **NAT Instance (t3.micro)** in a public subnet instead of a NAT Gateway.

Rationale:

1. **Free Tier eligibility** — The Workload Account has a fresh 12-month Free Tier window. A t3.micro instance is Free Tier eligible for 750 hours/month, making NAT effectively free during demo sessions.
2. **Cost savings** — Even outside Free Tier, a t3.micro costs ~$7.50/month versus ~$32/month for a NAT Gateway. During on-demand demos (2-hour sessions), the difference is $0.02 versus $0.09 — small in absolute terms but demonstrates the principle.
3. **FinOps demonstration value** — Choosing a NAT Instance explicitly demonstrates cost-conscious decision-making. This is a talking point in interviews: understanding trade-offs between managed services and cost optimisation.
4. **Sufficient for workload** — The platform's outbound traffic is minimal (container image pulls, API calls, notifications). A t3.micro provides adequate bandwidth for this use case.
5. **Terraform demonstration** — Configuring a NAT Instance requires more Terraform (security groups, source/dest check, user data, routing) than a NAT Gateway, showcasing deeper infrastructure knowledge.

Configuration details:

- Amazon Linux 2 AMI with IP forwarding enabled via user data
- Source/destination check disabled on the ENI
- Security group allowing outbound 80/443 and inbound from private subnet CIDRs
- Placed in a public subnet with an Elastic IP
- Private subnet route tables point 0.0.0.0/0 to the NAT Instance ENI

## Consequences

### Positive

- Zero cost during Free Tier eligibility period
- Demonstrates cost-awareness and FinOps thinking to hiring managers
- More Terraform code demonstrates deeper infrastructure configuration skills
- Adequate performance for the platform's lightweight outbound traffic
- Can be stopped when not in use (demo teardown destroys it entirely)

### Negative

- Single point of failure — no automatic failover (acceptable for a portfolio project with no SLA)
- Requires AMI maintenance and instance patching (mitigated by ephemeral demo model — instance is destroyed after each session)
- Lower bandwidth ceiling compared to NAT Gateway (5 Gbps vs 45 Gbps) — irrelevant at this scale
- More complex Terraform configuration increases potential for misconfiguration
- No automatic scaling — a single t3.micro handles all private subnet traffic (sufficient for this workload)
- If the instance becomes unhealthy during a demo, manual intervention is required (mitigated by short demo sessions)
