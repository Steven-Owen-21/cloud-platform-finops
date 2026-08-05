# Operational Runbook

This runbook covers common operational procedures for the Cloud Platform FinOps project. Each section includes prerequisites, step-by-step instructions, verification, and troubleshooting tips.

**Target audience:** Someone with repository access who hasn't used this platform before.

---

## Table of Contents

1. [Deploy a New Version](#1-deploy-a-new-version)
2. [Rollback a Deployment](#2-rollback-a-deployment)
3. [Spin Up a Demo](#3-spin-up-a-demo)
4. [Tear Down Infrastructure](#4-tear-down-infrastructure)
5. [View Application Logs](#5-view-application-logs)
6. [Respond to Cost Alerts](#6-respond-to-cost-alerts)
7. [Local Development](#7-local-development)

---

## 1. Deploy a New Version

Deploy a new version of the FinOps API through the CI/CD pipeline. Pushing to `main` auto-deploys to staging; production requires manual approval.

### Prerequisites

- Write access to the repository (push to `main` or merge a PR)
- GitHub repository secrets configured: `WORKLOAD_ACCOUNT_ID`, `SLACK_WEBHOOK_URL`
- GitHub environments configured: `production` (with required reviewers)
- AWS OIDC federation role `PipelineDeployRole` exists in the Workload Account

### Steps

1. **Create a feature branch and make changes:**

   ```bash
   git checkout -b feature/my-change
   # Make your code changes
   git add .
   git commit -m "feat: describe the change"
   git push -u origin feature/my-change
   ```

2. **Open a Pull Request:**

   ```bash
   gh pr create --title "feat: describe the change" --body "Description of changes"
   ```

   The CI pipeline (`.github/workflows/ci.yml`) runs automatically: lint → test → security scan → Terraform plan (posted as PR comment).

3. **Merge the PR once CI passes:**

   ```bash
   gh pr merge --squash
   ```

4. **Staging deployment happens automatically.** The CD pipeline (`.github/workflows/cd.yml`) triggers on push to `main`:
   - Builds the Docker image and pushes to ECR (tagged with commit SHA)
   - Runs `terraform apply` for the staging environment
   - Performs health checks against the staging ALB
   - Runs integration tests against staging

5. **Approve the production deployment:**
   - Navigate to **Actions** → the running CD workflow → the `deploy-prod` job
   - Click **Review deployments** → select `production` → **Approve and deploy**
   - The pipeline deploys to production and verifies health

### Verification

```bash
# Check the staging deployment
curl https://<staging-alb-url>/health

# Check the production deployment (after approval)
curl https://<production-alb-url>/health

# Expected response:
# { "status": "healthy", "version": "1.0.0", "uptime": ..., "timestamp": "..." }
```

Check the GitHub Actions run for a green status and Slack notification.

### Troubleshooting

| Symptom | Likely Cause | Action |
|---------|--------------|--------|
| CI fails at lint | Code formatting issue | Run `npm run lint -- --fix` locally |
| CI fails at security-scan | HIGH/CRITICAL finding in Terraform or container | Check tfsec/Trivy output in the Actions log |
| Staging deploy fails | Terraform state drift or invalid config | Check `terraform plan` output in the Actions log |
| Health check fails post-deploy | Application crash or misconfigured env vars | Check ECS task logs in CloudWatch (see [View Logs](#5-view-application-logs)) |
| Production approval not appearing | Environment protection not configured | Ensure `production` environment has required reviewers in repo Settings → Environments |

---

## 2. Rollback a Deployment

The platform has two rollback mechanisms: automatic (ECS circuit breaker) and manual.

### Prerequisites

- AWS CLI configured with access to the Workload Account
- Knowledge of the target environment (`staging` or `production`)

### Automatic Rollback (Circuit Breaker)

ECS is configured with a deployment circuit breaker. If the new task fails health checks 3 times consecutively, ECS automatically rolls back to the last stable task definition. No manual intervention is required.

The CD pipeline adds a second layer: if the `/health` endpoint doesn't return HTTP 200 within 5 minutes of deploy, the pipeline triggers an explicit rollback.

### Manual Rollback Steps

1. **Identify the previous stable task definition:**

   ```bash
   # List recent task definition revisions
   aws ecs list-task-definitions \
     --family-prefix finops-api-staging \
     --sort DESC \
     --max-items 5 \
     --region eu-west-2
   ```

2. **Update the ECS service to use the previous task definition:**

   ```bash
   # Replace <PREVIOUS_TASK_DEF_ARN> with the ARN from step 1
   aws ecs update-service \
     --cluster finops-staging \
     --service finops-api-staging \
     --task-definition <PREVIOUS_TASK_DEF_ARN> \
     --force-new-deployment \
     --region eu-west-2
   ```

3. **Wait for the service to stabilise:**

   ```bash
   aws ecs wait services-stable \
     --cluster finops-staging \
     --services finops-api-staging \
     --region eu-west-2
   ```

   For production, replace `finops-staging` with `finops-production` and `finops-api-staging` with `finops-api-production`.

### Verification

```bash
# Confirm the service is running the expected task definition
aws ecs describe-services \
  --cluster finops-staging \
  --services finops-api-staging \
  --query "services[0].{taskDef: taskDefinition, running: runningCount, desired: desiredCount}" \
  --region eu-west-2

# Confirm the health endpoint responds
curl https://<alb-url>/health
```

### Troubleshooting

| Symptom | Likely Cause | Action |
|---------|--------------|--------|
| Rollback fails with "service not found" | Wrong cluster/service name | Double-check cluster and service names in the AWS Console |
| Service unstable after rollback | Previous task def also broken | Roll back further — try an earlier revision |
| Tasks draining takes too long | Active connections holding | Wait for the deregistration delay (default 300s) or adjust target group settings |

---

## 3. Spin Up a Demo

Launch a full staging environment in real AWS for live demonstrations using the `demo.yml` workflow.

### Prerequisites

- Repository collaborator access (to trigger workflow_dispatch)
- GitHub repository secrets configured: `WORKLOAD_ACCOUNT_ID`, `SLACK_WEBHOOK_URL`
- `demo` GitHub environment configured
- AWS OIDC role and Terraform state bucket exist

### Steps

1. **Trigger the demo workflow via CLI:**

   ```bash
   gh workflow run demo.yml --field duration_hours=2
   ```

   Or via the GitHub UI: **Actions** → **Demo - On-Demand Deployment** → **Run workflow** → select duration → **Run workflow**

2. **Wait for deployment to complete** (~10-15 minutes):

   ```bash
   # Watch the workflow run
   gh run watch
   ```

3. **Get the ALB URL from the workflow output:**

   ```bash
   # List recent runs and find the demo run
   gh run view --log | grep "ALB URL"
   ```

   The URL is also posted in the **Actions** run summary.

4. **Test the demo endpoints:**

   ```bash
   ALB_URL="<url-from-workflow-output>"
   curl http://${ALB_URL}/health
   curl http://${ALB_URL}/costs/summary
   curl http://${ALB_URL}/resources/idle
   curl http://${ALB_URL}/recommendations
   ```

5. **Teardown happens automatically** after the configured duration. To teardown early, cancel the workflow run:

   ```bash
   gh run cancel <RUN_ID>
   ```

   The teardown job runs even on cancellation (`if: always()`).

### Verification

```bash
# Confirm the demo is live
curl -s http://${ALB_URL}/health | jq .

# Confirm teardown completed (after duration expires)
aws ecs describe-services \
  --cluster finops-staging \
  --services finops-api-staging \
  --region eu-west-2 \
  --query "services[0].status"
# Should return "INACTIVE" or the service should not exist
```

### Troubleshooting

| Symptom | Likely Cause | Action |
|---------|--------------|--------|
| Workflow fails at Terraform Apply | State lock held or resource conflict | Check for other running demo workflows; wait for lock to release |
| No ALB URL in output | Terraform output not defined | Check `terraform output alb_url` in the infrastructure directory |
| Demo still running after timeout | Workflow was cancelled mid-wait | Manually run `terraform destroy` (see [Tear Down](#4-tear-down-infrastructure)) |
| Cost exceeds £2 estimate | Demo ran longer than expected | Check the 4-hour safety alert; ensure teardown completed |

---

## 4. Tear Down Infrastructure

Destroy all provisioned AWS resources. Use when a demo didn't clean up properly or when decommissioning an environment.

### Prerequisites

- AWS CLI configured with credentials that can assume `PipelineDeployRole`
- Terraform v1.6.x installed locally
- Access to the Terraform state bucket in S3

### Steps

1. **Configure AWS credentials:**

   ```bash
   # If using SSO/OIDC locally
   aws sso login --profile workload

   # Or assume the deploy role directly
   aws sts assume-role \
     --role-arn arn:aws:iam::<WORKLOAD_ACCOUNT_ID>:role/PipelineDeployRole \
     --role-session-name teardown-session \
     --region eu-west-2
   ```

2. **Navigate to the infrastructure directory:**

   ```bash
   cd infrastructure
   ```

3. **Initialise Terraform with the correct state backend:**

   ```bash
   # For staging
   terraform init -backend-config="key=staging/terraform.tfstate"

   # For production
   terraform init -backend-config="key=production/terraform.tfstate"
   ```

4. **Run Terraform destroy:**

   ```bash
   # For staging
   terraform destroy \
     -var-file="environments/staging/terraform.tfvars" \
     -auto-approve

   # For production (be very careful!)
   terraform destroy \
     -var-file="environments/production/terraform.tfvars" \
     -auto-approve
   ```

5. **Verify all resources are destroyed:**

   ```bash
   # Check for remaining ECS services
   aws ecs list-services --cluster finops-staging --region eu-west-2

   # Check for remaining ALBs
   aws elbv2 describe-load-balancers --region eu-west-2 \
     --query "LoadBalancers[?contains(LoadBalancerName, 'finops')]"

   # Check for orphaned DynamoDB tables
   aws dynamodb list-tables --region eu-west-2 \
     --query "TableNames[?contains(@, 'finops')]"
   ```

### Verification

```bash
# Terraform state should show 0 resources
terraform show

# AWS resources should be gone
aws ecs describe-clusters \
  --clusters finops-staging \
  --region eu-west-2 \
  --query "clusters[0].status"
# Should return "INACTIVE" or not found
```

### Troubleshooting

| Symptom | Likely Cause | Action |
|---------|--------------|--------|
| "Error acquiring the state lock" | Another process holds the lock | Wait, or force-unlock: `terraform force-unlock <LOCK_ID>` |
| Destroy fails on a specific resource | Resource has dependencies or delete protection | Check the error message; manually remove delete protection if needed |
| ECR repository won't delete | Contains images | Add `-force` or empty the repo first: `aws ecr batch-delete-image ...` |
| S3 bucket won't delete | Bucket not empty | Empty the bucket first: `aws s3 rm s3://<bucket> --recursive` |

---

## 5. View Application Logs

Application logs are emitted in structured JSON format to CloudWatch Logs.

### Prerequisites

- AWS CLI configured with access to the Workload Account
- Alternatively, access to the AWS Console

### Steps — AWS Console

1. Open **CloudWatch** → **Log groups** in the eu-west-2 region
2. Find the log group: `/ecs/finops-api-staging` or `/ecs/finops-api-production`
3. Click into a log stream (one per task instance)
4. Use **Filter events** to search by fields, e.g.: `{ $.level = "error" }`

### Steps — AWS CLI

1. **List recent log events:**

   ```bash
   aws logs tail /ecs/finops-api-staging \
     --since 1h \
     --format short \
     --region eu-west-2
   ```

2. **Follow logs in real time (like `tail -f`):**

   ```bash
   aws logs tail /ecs/finops-api-staging \
     --follow \
     --region eu-west-2
   ```

3. **Search for errors:**

   ```bash
   aws logs filter-log-events \
     --log-group-name /ecs/finops-api-staging \
     --filter-pattern '{ $.level = "error" }' \
     --start-time $(date -d '1 hour ago' +%s000) \
     --region eu-west-2 \
     --query "events[].message" \
     --output text
   ```

4. **Search by request ID:**

   ```bash
   aws logs filter-log-events \
     --log-group-name /ecs/finops-api-staging \
     --filter-pattern '{ $.requestId = "abc-123-def" }' \
     --region eu-west-2 \
     --query "events[].message" \
     --output text
   ```

5. **View Lambda function logs:**

   ```bash
   # Remediation Lambda
   aws logs tail /aws/lambda/finops-remediation --since 1h --region eu-west-2

   # Orphaned Resource Scanner
   aws logs tail /aws/lambda/finops-scanner --since 1h --region eu-west-2

   # Cost Report Generator
   aws logs tail /aws/lambda/finops-reporter --since 1h --region eu-west-2
   ```

### Verification

```bash
# Confirm log groups exist
aws logs describe-log-groups \
  --log-group-name-prefix /ecs/finops-api \
  --region eu-west-2 \
  --query "logGroups[].logGroupName"
```

### Troubleshooting

| Symptom | Likely Cause | Action |
|---------|--------------|--------|
| No log group found | Environment not deployed or log group name differs | Check ECS task definition for the configured `awslogs-group` |
| Logs are not JSON | App isn't using structured logger | Check `finops-api/src/utils/logger.mjs` is initialised correctly |
| "Access Denied" on log queries | IAM permissions insufficient | Ensure your role has `logs:GetLogEvents` and `logs:FilterLogEvents` |
| Logs stop abruptly | Task crashed or was replaced | Check ECS events: `aws ecs describe-services --cluster <cluster> --services <service>` |

---

## 6. Respond to Cost Alerts

The platform sends cost alerts via SNS (email) and Slack when budget thresholds are breached or spending anomalies are detected.

### Prerequisites

- Access to the Slack channel receiving alerts (or the email subscription)
- AWS CLI configured with access to the Workload Account
- Understanding of the budget thresholds: 50%, 80%, 100% of monthly limit

### Steps

1. **Identify the alert type.** Alerts come from one of:
   - **AWS Budgets** — threshold breached (50%, 80%, or 100% of monthly budget)
   - **Cost Anomaly Detection** — unexpected spending pattern detected
   - **Orphaned Resource Scanner** — unused resources found with cost estimates

2. **Check current spend:**

   ```bash
   # Get month-to-date costs
   aws ce get-cost-and-usage \
     --time-period Start=$(date +%Y-%m-01),End=$(date +%Y-%m-%d) \
     --granularity MONTHLY \
     --metrics "UnblendedCost" \
     --region us-east-1
   ```

3. **Investigate the source of unexpected costs:**

   ```bash
   # Break down costs by service
   aws ce get-cost-and-usage \
     --time-period Start=$(date +%Y-%m-01),End=$(date +%Y-%m-%d) \
     --granularity DAILY \
     --metrics "UnblendedCost" \
     --group-by Type=DIMENSION,Key=SERVICE \
     --region us-east-1

   # Check for running resources that should be stopped
   aws ecs list-services --cluster finops-staging --region eu-west-2
   aws ecs list-services --cluster finops-production --region eu-west-2

   # Check for orphaned resources
   aws ec2 describe-volumes \
     --filters Name=status,Values=available \
     --query "Volumes[].{ID:VolumeId,Size:Size,Created:CreateTime}" \
     --region eu-west-2

   aws ec2 describe-addresses \
     --query "Addresses[?AssociationId==null].{IP:PublicIp,AllocId:AllocationId}" \
     --region eu-west-2
   ```

4. **Take corrective action based on findings:**

   ```bash
   # If non-prod services are running outside business hours, trigger scale-down
   aws lambda invoke \
     --function-name finops-remediation \
     --payload '{"action": "scale-down"}' \
     --region eu-west-2 \
     /dev/stdout

   # If a demo wasn't torn down, destroy it
   # (see "Tear Down Infrastructure" section above)

   # If orphaned EBS volumes exist, delete them
   aws ec2 delete-volume --volume-id <VOLUME_ID> --region eu-west-2

   # If unused Elastic IPs exist, release them
   aws ec2 release-address --allocation-id <ALLOC_ID> --region eu-west-2
   ```

5. **Acknowledge and document** the alert resolution in your team channel or incident log.

### Verification

```bash
# Confirm services are scaled down (if remediation was triggered)
aws ecs describe-services \
  --cluster finops-staging \
  --services finops-api-staging \
  --query "services[0].desiredCount" \
  --region eu-west-2
# Should return 0 if scaled down

# Confirm cost trend is decreasing (check next day)
aws ce get-cost-and-usage \
  --time-period Start=$(date -d '-1 day' +%Y-%m-%d),End=$(date +%Y-%m-%d) \
  --granularity DAILY \
  --metrics "UnblendedCost" \
  --region us-east-1
```

### Troubleshooting

| Symptom | Likely Cause | Action |
|---------|--------------|--------|
| Alert received but no abnormal spend | False positive from anomaly detection | Review the anomaly in AWS Cost Explorer → Cost Anomaly Detection |
| Budget alert at 100% but demo was brief | Charges from other services (data transfer, etc.) | Check breakdown by service; adjust budget threshold if needed |
| Remediation Lambda didn't scale down | Lambda invocation failed or IAM permissions | Check Lambda logs (see [View Logs](#5-view-application-logs)) |
| Orphaned resources keep reappearing | Terraform not cleaning up properly | Investigate Terraform state; ensure `terraform destroy` completes fully |

---

## 7. Local Development

Run the full platform locally using Docker Compose with DynamoDB Local and LocalStack.

### Prerequisites

- Docker and Docker Compose v2 installed
- Node.js 20.x and npm installed
- Git clone of this repository
- Copy `.env.example` to `.env` (adjust values as needed)

### Steps

1. **Clone the repository and set up environment:**

   ```bash
   git clone <repository-url>
   cd cloud-platform-finops
   cp .env.example .env
   ```

2. **Start the local development stack:**

   ```bash
   docker compose up -d
   ```

   This starts four services:
   - `finops-api` — FinOps Dashboard API at http://localhost:3000
   - `dynamodb-local` — DynamoDB Local at http://localhost:8000
   - `localstack` — AWS emulator at http://localhost:4566
   - `grafana` — Metrics dashboard at http://localhost:3001 (admin/admin)

3. **Wait for all services to be healthy:**

   ```bash
   docker compose ps
   # All services should show "healthy" status
   ```

4. **Seed the database with sample data:**

   ```bash
   ./scripts/seed-data.sh
   ```

5. **Verify the API is running:**

   ```bash
   curl http://localhost:3000/health
   curl http://localhost:3000/costs/summary
   curl http://localhost:3000/resources/idle
   curl http://localhost:3000/recommendations
   ```

6. **Run the test suite:**

   ```bash
   # FinOps API tests
   cd finops-api
   npm test

   # Lambda tests
   cd ../lambdas/remediation && npm test
   cd ../scanner && npm test
   cd ../reporter && npm test
   ```

7. **Run Terraform against LocalStack (integration test):**

   ```bash
   ./scripts/localstack-apply.sh
   ```

8. **Stop the local stack when finished:**

   ```bash
   docker compose down
   ```

   To also remove volumes (DynamoDB data, Grafana config):

   ```bash
   docker compose down -v
   ```

### Verification

```bash
# Check all containers are running and healthy
docker compose ps --format "table {{.Name}}\t{{.Status}}\t{{.Ports}}"

# Verify DynamoDB tables were created
aws dynamodb list-tables \
  --endpoint-url http://localhost:8000 \
  --region eu-west-2

# Verify LocalStack services are healthy
curl http://localhost:4566/_localstack/health

# Verify Grafana is accessible
curl -s http://localhost:3001/api/health
```

### Troubleshooting

| Symptom | Likely Cause | Action |
|---------|--------------|--------|
| `finops-api` container keeps restarting | DynamoDB Local not ready yet | Wait for healthcheck; check logs: `docker compose logs finops-api` |
| Port 3000 already in use | Another process on that port | Stop the other process or change the port in `.env` |
| LocalStack fails to start | Docker socket permission issue | Ensure Docker is running and your user is in the `docker` group |
| Seed script fails | DynamoDB tables not yet created | Wait for LocalStack init scripts to complete: `docker compose logs localstack` |
| Grafana shows no data | API hasn't generated metrics yet | Make a few API requests first, then refresh Grafana |
| `npm test` fails with import errors | Dependencies not installed | Run `npm install` in the project directory |

---

## Quick Reference

| Operation | Command |
|-----------|---------|
| Start local stack | `docker compose up -d` |
| Stop local stack | `docker compose down` |
| Run all tests | `npm test` (in each project directory) |
| Trigger demo | `gh workflow run demo.yml --field duration_hours=2` |
| View staging logs | `aws logs tail /ecs/finops-api-staging --follow --region eu-west-2` |
| Manual rollback | `aws ecs update-service --cluster <cluster> --service <service> --task-definition <prev-arn> --force-new-deployment` |
| Destroy staging | `cd infrastructure && terraform destroy -var-file="environments/staging/terraform.tfvars" -auto-approve` |
| Check current costs | `aws ce get-cost-and-usage --time-period Start=$(date +%Y-%m-01),End=$(date +%Y-%m-%d) --granularity MONTHLY --metrics "UnblendedCost" --region us-east-1` |
