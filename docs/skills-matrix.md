# Skills Matrix — Cloud Platform FinOps

> Maps each project component to specific DevOps/Cloud Engineer job requirements (targeting £35–55K roles).

## Skills Demonstrated

| Skill Category | Project Component | Technologies Used | Job Requirement Demonstrated |
|---|---|---|---|
| **Infrastructure as Code** | Terraform modules (`network`, `compute`, `monitoring`, `security`, `governance`, `data`) | Terraform, HCL, Workspaces, tfvars, S3 remote state, DynamoDB locking | "Terraform experience", "IaC best practices" |
| **Infrastructure as Code** | Multi-environment provisioning (dev / staging / prod) | Terraform workspaces, environment-specific tfvars, variable inheritance | "Multi-environment infrastructure", "Environment isolation" |
| **Infrastructure as Code** | State management and module design | S3 backend, DynamoDB lock table, reusable module composition | "Terraform state management", "Modular IaC" |
| **CI/CD Pipelines** | GitHub Actions multi-stage pipeline (`ci.yml`, `cd.yml`) | GitHub Actions, YAML workflows, reusable workflows, matrix builds | "CI/CD pipeline design", "Automated deployment" |
| **CI/CD Pipelines** | OIDC federation and cross-account deployment | GitHub OIDC provider, AWS STS AssumeRoleWithWebIdentity | "Zero-trust CI/CD", "Keyless authentication" |
| **CI/CD Pipelines** | Automated rollback and deployment gates | Health-check validation, manual approval gates, ECS circuit breaker | "Deployment strategies", "Rollback procedures" |
| **CI/CD Pipelines** | Demo workflow with one-command deploy/teardown | GitHub Actions manual dispatch, terraform apply/destroy automation | "Infrastructure automation", "Self-service deployment" |
| **Containers & Orchestration** | ECS Fargate service with auto-scaling | Docker, ECS Fargate, task definitions, target tracking scaling policies | "Container orchestration", "Docker" |
| **Containers & Orchestration** | Multi-stage Dockerfile and ECR | Docker multi-stage builds, ECR repository, image tagging by commit SHA | "Container image optimisation", "Registry management" |
| **Containers & Orchestration** | Health checks and rolling deployments | ECS deployment circuit breaker, ALB health checks, rolling update config | "Zero-downtime deployments", "Service reliability" |
| **Containers & Orchestration** | Fargate Spot for non-production | ECS Fargate Spot capacity provider, cost-optimised task placement | "Cost-aware container scheduling" |
| **Cloud Networking** | VPC with public/private subnet architecture | VPC, subnets (multi-AZ), route tables, Internet Gateway | "AWS networking", "VPC design" |
| **Cloud Networking** | NAT Instance and ALB configuration | NAT Instance (t3.micro), Application Load Balancer, target groups | "Network architecture", "Load balancing" |
| **Cloud Networking** | Security groups and network isolation | Security groups (least-privilege ingress/egress), private compute subnets | "Network security", "Defence in depth" |
| **Cloud Networking** | VPC Flow Logs for traffic auditing | VPC Flow Logs, CloudWatch Logs integration | "Network monitoring", "Audit logging" |
| **Monitoring & Observability** | CloudWatch dashboards and alarms | CloudWatch Dashboards, Metric Alarms, composite alarms | "Monitoring and alerting", "Observability" |
| **Monitoring & Observability** | Structured JSON logging | Winston/Pino, JSON log format, requestId correlation | "Structured logging", "Log aggregation" |
| **Monitoring & Observability** | Distributed tracing with X-Ray | AWS X-Ray, trace IDs, service map | "Distributed tracing", "Performance monitoring" |
| **Monitoring & Observability** | Local Grafana dashboard | Grafana, Docker Compose, metrics visualisation | "Dashboarding", "Grafana" |
| **Security** | IAM least-privilege roles and policies | IAM roles, inline/managed policies, condition keys, trust policies | "Security best practices", "IAM" |
| **Security** | OIDC federation (no stored credentials) | GitHub OIDC, STS, cross-account role assumption | "Identity federation", "Zero-trust security" |
| **Security** | Service Control Policies (SCPs) | AWS Organizations SCPs, deny policies, guardrails | "Governance controls", "Preventive security" |
| **Security** | Infrastructure security scanning | tfsec, Checkov, policy-as-code, CI gate on HIGH/CRITICAL | "Security scanning", "Shift-left security" |
| **Security** | Container image scanning | Trivy, ECR native scanning, vulnerability reporting | "Container security", "Vulnerability management" |
| **Security** | Secrets management | AWS Secrets Manager, runtime injection into ECS tasks | "Secrets management", "Secure configuration" |
| **Cost Management / FinOps** | AWS Budgets with tiered alerting | AWS Budgets (50%, 80%, 100% thresholds), SNS alert actions | "Cost optimisation", "FinOps" |
| **Cost Management / FinOps** | Cost Anomaly Detection | AWS Cost Anomaly Detection, anomaly monitors, alert subscriptions | "Anomaly detection", "Cost monitoring" |
| **Cost Management / FinOps** | Automated remediation (off-hours scale-down) | Lambda, EventBridge schedules, ECS UpdateService API | "Automated cost controls", "Resource scheduling" |
| **Cost Management / FinOps** | Orphaned resource scanner | Lambda, EC2/ELB describe APIs, cost estimation, SNS alerts | "Resource lifecycle management", "Waste elimination" |
| **Cost Management / FinOps** | Cost report generation | Lambda, Cost Explorer API, Slack webhook, SNS email delivery | "Cost reporting", "FinOps practices" |
| **Cost Management / FinOps** | Fargate Spot and NAT Instance cost savings | Fargate Spot capacity, t3.micro NAT Instance vs NAT Gateway | "Cost-conscious architecture", "Right-sizing" |
| **Multi-Account Governance** | AWS Organizations with OU structure | AWS Organizations, Organizational Units (Workloads, Security, Shared-Services) | "Enterprise AWS", "Multi-account" |
| **Multi-Account Governance** | Service Control Policies | SCPs restricting region usage, enforcing tagging, protecting CloudTrail | "Governance at scale", "Policy enforcement" |
| **Multi-Account Governance** | Cross-account IAM roles | IAM trust policies, cross-account AssumeRole, external ID patterns | "Cross-account access", "Federated identity" |
| **Multi-Account Governance** | Centralised logging strategy | CloudTrail aggregation, VPC Flow Logs, centralised log account pattern | "Centralised logging", "Compliance" |
| **Scripting & Development** | Node.js FinOps Dashboard API | Node.js, ESM, Express, DynamoDB SDK v3, structured error handling | "Scripting", "Node.js/Python" |
| **Scripting & Development** | Lambda functions (Remediation, Scanner, Reporter) | Node.js Lambda, AWS SDK v3, EventBridge triggers, SNS integration | "Serverless development", "Event-driven architecture" |
| **Scripting & Development** | Testing suite (unit, property-based, integration) | Vitest, fast-check, supertest, LocalStack, DynamoDB Local | "Test-driven development", "Automated testing" |
| **Scripting & Development** | Build tooling and developer experience | Makefile, npm scripts, Docker Compose, ESM modules | "Build automation", "Developer tooling" |
| **Documentation & Process** | Architecture Decision Records (ADRs) | ADR format, decision logging, trade-off analysis | "Technical documentation" |
| **Documentation & Process** | Operational runbooks | Step-by-step procedures for deploy, rollback, incident response | "Runbook creation", "Operational readiness" |
| **Documentation & Process** | README with architecture diagrams | Mermaid diagrams, system topology, data flow documentation | "Technical writing", "Architecture documentation" |
| **Documentation & Process** | Contributing guide and local setup docs | Setup instructions, PR workflow, code standards | "Developer onboarding", "Process documentation" |

## Job Posting Keywords Addressed

This project directly demonstrates experience with the following terms commonly found in DevOps/Cloud Engineer job listings (£35–55K):

**Infrastructure & Cloud:**
Terraform, Infrastructure as Code, AWS, Multi-account, VPC, Networking, Subnets, NAT, Load Balancers, Security Groups, ECS, Fargate, Serverless, Lambda, DynamoDB, S3, CloudFormation (concepts transferable), EC2

**CI/CD & Automation:**
GitHub Actions, CI/CD pipelines, Automated deployment, GitOps, OIDC, Continuous Integration, Continuous Delivery, Pipeline design, Automated rollback, Blue-green / Rolling deployments

**Containers & Orchestration:**
Docker, Container orchestration, ECS Fargate, ECR, Multi-stage builds, Auto-scaling, Health checks, Container security

**Security:**
IAM, Least privilege, Security scanning, tfsec, Trivy, Secrets Manager, OIDC federation, SCPs, VPC Flow Logs, Shift-left security, Policy as code

**Monitoring & Observability:**
CloudWatch, Alarms, Dashboards, Structured logging, X-Ray, Distributed tracing, Grafana, Alerting, Observability

**FinOps & Cost Management:**
Cost optimisation, FinOps, AWS Budgets, Cost Anomaly Detection, Resource scheduling, Right-sizing, Spot instances, Waste reduction

**Governance & Compliance:**
AWS Organizations, Service Control Policies, Multi-account governance, Tagging strategy, Config Rules, Audit logging, Centralised logging

**Development & Testing:**
Node.js, Python, REST APIs, Test-driven development, Property-based testing, Integration testing, LocalStack, Vitest

**Process & Documentation:**
ADRs, Runbooks, Technical documentation, Agile, Infrastructure documentation, Contributing guides
