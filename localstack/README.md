# LocalStack Configuration

This directory contains LocalStack initialisation scripts for the Cloud Platform FinOps local development environment.

## Services Enabled

The following AWS services are emulated via LocalStack (configured in the root `docker-compose.yml`):

| Service | Purpose |
|---------|---------|
| S3 | Terraform remote state storage |
| SQS | Message queuing (future use) |
| SNS | Event notifications (infrastructure-events, deployment-status, cost-alerts) |
| Lambda | Cost governance functions |
| IAM | Role and policy emulation |
| Secrets Manager | Application secrets |
| EventBridge | Scheduled event triggers |

## Init Scripts

Files in `init-scripts/` are automatically executed by LocalStack on startup (mounted to `/etc/localstack/init/ready.d/`).

- **init-aws.sh** — Creates S3 buckets, DynamoDB tables, and SNS topics

## Usage

```bash
# Start the full stack from the project root
docker compose up -d

# LocalStack init scripts run automatically on container startup
# Check logs to confirm:
docker compose logs localstack
```

## Endpoints

- LocalStack: http://localhost:4566
- DynamoDB Local: http://localhost:8000 (separate container for better reliability)
