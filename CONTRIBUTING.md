# Contributing

Guide for working with the Cloud Platform FinOps repository, including setup, testing, and PR workflow.

## 1. Repository Structure

```
cloud-platform-finops/
├── .github/
│   └── workflows/
│       ├── ci.yml                 # PR checks: lint, test, security scan
│       ├── cd.yml                 # Deploy: staging → approval → production
│       ├── ci-integration.yml     # LocalStack integration tests
│       └── demo.yml               # On-demand AWS demo deployment
├── infrastructure/
│   ├── main.tf                    # Root module composition
│   ├── backend.tf                 # S3 remote state configuration
│   ├── provider.tf                # AWS provider (eu-west-2)
│   ├── variables.tf               # Common variables and tags
│   ├── versions.tf                # Terraform version constraints
│   ├── modules/
│   │   ├── network/               # VPC, subnets, NAT Instance, routing
│   │   ├── compute/               # ECS Fargate, ALB, auto-scaling
│   │   ├── monitoring/            # CloudWatch dashboards, alarms, X-Ray
│   │   ├── security/              # IAM roles, Secrets Manager, Flow Logs
│   │   ├── governance/            # Budgets, Cost Anomaly Detection, Lambdas
│   │   ├── notifications/         # SNS topics, subscriptions
│   │   ├── organizations/         # OUs, SCPs, cross-account roles
│   │   └── data/                  # DynamoDB tables, ECR repository
│   └── environments/
│       ├── dev/                    # Dev tfvars
│       ├── staging/                # Staging tfvars
│       ├── production/             # Production tfvars
│       └── local/                  # LocalStack tfvars
├── finops-api/
│   ├── src/
│   │   ├── index.mjs              # Express app entry point
│   │   ├── routes/                # API route handlers
│   │   ├── services/              # Business logic layer
│   │   ├── data/                  # DynamoDB client and data access
│   │   ├── middleware/            # Validation, error handling, logging
│   │   └── utils/                 # Logger, config utilities
│   ├── tests/                     # Unit, integration, and property tests
│   ├── Dockerfile                 # Multi-stage production build
│   ├── docker-compose.yml         # Local dev (API + DynamoDB Local)
│   ├── Makefile                   # Common targets: start, test, lint, build
│   └── package.json
├── lambdas/
│   ├── remediation/               # Business hours ECS scaling
│   ├── scanner/                   # Orphaned resource detection
│   ├── reporter/                  # Monthly cost report generation
│   ├── shared/                    # Shared utilities across Lambdas
│   └── package.json
├── localstack/
│   ├── init-scripts/              # LocalStack initialisation scripts
│   └── docker-compose.env         # LocalStack environment config
├── scripts/
│   ├── localstack-deploy.sh       # Provision Terraform against LocalStack
│   ├── localstack-teardown.sh     # Tear down LocalStack resources
│   └── seed-data.sh              # Seed DynamoDB with sample data
├── tests/
│   └── integration/               # Cross-component integration tests
├── docs/
│   ├── adr/                       # Architecture Decision Records
│   ├── cost-estimate.md           # Demo and deployment cost breakdown
│   └── centralised-logging-strategy.md
├── docker-compose.yml             # Full local stack (API + LocalStack + Grafana)
├── .env.example                   # Environment variable template
└── .env.local                     # Local development defaults
```

## 2. Prerequisites

| Tool | Version | Purpose |
|------|---------|---------|
| Node.js | 20 LTS | API and Lambda runtime |
| Docker | 24+ | Container builds and local services |
| Docker Compose | v2+ | Local development orchestration |
| Terraform | 1.6+ | Infrastructure provisioning |
| AWS CLI | v2 | AWS interaction and credential management |
| Git | 2.40+ | Version control |

Optional but recommended:

| Tool | Purpose |
|------|---------|
| [LocalStack CLI](https://docs.localstack.cloud/getting-started/installation/) | `localstack start` shortcut |
| [actionlint](https://github.com/rhysd/actionlint) | GitHub Actions workflow linting |
| [tfsec](https://github.com/aquasecurity/tfsec) | Terraform security scanning |

## 3. Local Development Setup

### Quick start

```bash
# Clone the repository
git clone https://github.com/<org>/cloud-platform-finops.git
cd cloud-platform-finops

# Start the full local stack (API + DynamoDB Local + LocalStack + Grafana)
docker compose up -d

# Install API dependencies
cd finops-api
npm install

# Seed local DynamoDB with sample data
cd ../scripts
bash seed-data.sh

# Install Lambda dependencies
cd ../lambdas
npm install
```

### Verify setup

```bash
# API health check
curl http://localhost:3000/health

# Check LocalStack services
curl http://localhost:4566/_localstack/health

# Grafana dashboard
open http://localhost:3001
```

### Running just the API

```bash
cd finops-api
docker compose up -d    # Starts API + DynamoDB Local only
npm run dev             # Or run directly with hot-reload
```

## 4. Running Tests

### Unit tests

```bash
# FinOps API tests
cd finops-api
npm test

# Lambda tests
cd lambdas
npm test

# Run with coverage
npm test -- --coverage
```

### Property-based tests

```bash
# Run property tests (fast-check, 100+ iterations)
cd finops-api
npm run test:properties

cd ../lambdas
npm run test:properties
```

### Integration tests

```bash
# Requires Docker Compose running (LocalStack + DynamoDB Local)
docker compose up -d

# Run integration tests
cd tests/integration
npm test
```

### All tests

```bash
# From project root — runs unit + property + integration
npm test
```

## 5. Code Style

### JavaScript/Node.js

- **ESLint** for linting (configured in each package.json)
- **Prettier** for formatting
- ESM modules (`"type": "module"` in package.json)
- `.mjs` file extension for all source files

```bash
# Lint
npm run lint

# Fix auto-fixable issues
npm run lint:fix

# Format
npx prettier --write "src/**/*.mjs"
```

### Terraform

- **terraform fmt** for formatting
- **terraform validate** for syntax and configuration checks
- **tfsec** for security scanning

```bash
cd infrastructure
terraform fmt -recursive
terraform validate
tfsec .
```

### General conventions

- Commit messages follow [Conventional Commits](https://www.conventionalcommits.org/)
- Maximum line length: 120 characters
- No unused imports or variables
- All functions and modules include JSDoc or inline comments where logic is non-obvious

## 6. PR Workflow

### Branch naming

```
feat/<short-description>     # New features
fix/<short-description>      # Bug fixes
docs/<short-description>     # Documentation changes
refactor/<short-description> # Code restructuring
ci/<short-description>       # Pipeline/workflow changes
infra/<short-description>    # Infrastructure changes
```

### Commit messages

Follow [Conventional Commits](https://www.conventionalcommits.org/):

```
feat(api): add /recommendations endpoint
fix(scanner): handle empty EBS volume list
docs: update cost estimate for new region pricing
ci: add Trivy container scanning stage
infra(network): switch NAT Gateway to NAT Instance
```

### Creating a PR

1. Create a branch from `main`:
   ```bash
   git checkout -b feat/my-feature
   ```

2. Make changes, commit with conventional messages

3. Push and create PR:
   ```bash
   git push -u origin feat/my-feature
   gh pr create --title "feat: short description" --body "## Summary\n..."
   ```

4. CI automatically runs: lint → test → security scan → Terraform plan

5. PR requires:
   - All CI checks passing
   - At least one approving review
   - Terraform plan output reviewed (posted as PR comment)
   - No HIGH/CRITICAL security findings

### Review checklist

- [ ] Tests added or updated for changes
- [ ] Terraform `validate` and `plan` succeed
- [ ] No security scan findings introduced
- [ ] Documentation updated if behaviour changes
- [ ] Cost impact considered for infrastructure changes

## 7. Deployment Process

```
┌─────────────┐     ┌─────────────┐     ┌──────────────┐     ┌─────────────┐
│  Merge to   │────▶│   Deploy    │────▶│  Integration │────▶│   Manual    │
│    main     │     │   Staging   │     │    Tests     │     │  Approval   │
└─────────────┘     └─────────────┘     └──────────────┘     └──────┬──────┘
                                                                     │
                                                                     ▼
                                                              ┌─────────────┐
                                                              │   Deploy    │
                                                              │ Production  │
                                                              └─────────────┘
```

### Stages

1. **Merge to main** — triggers the CD pipeline automatically
2. **Deploy staging** — `terraform apply` + ECS service update in staging environment
3. **Integration tests** — health checks and API endpoint validation against staging
4. **Manual approval** — required before production deployment (GitHub Environments protection rule)
5. **Deploy production** — `terraform apply` + ECS service update in production environment
6. **Post-deploy verification** — health check within 5 minutes; automatic rollback on failure

### Rollback

If a production deployment fails health checks:
1. ECS circuit breaker automatically reverts to the last stable task definition
2. Pipeline detects failure and triggers explicit rollback
3. Notification sent to Slack with rollback details

### Demo deployment

For live demonstrations (not part of normal deployment flow):

```bash
# Trigger demo workflow (deploys staging to real AWS)
gh workflow run demo.yml

# Manually tear down if needed
cd infrastructure
terraform destroy -var-file=environments/staging/terraform.tfvars
```

See [docs/cost-estimate.md](docs/cost-estimate.md) for expected demo costs.
