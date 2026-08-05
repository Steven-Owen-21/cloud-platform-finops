# Cost Estimate

This document details the expected costs for operating the Cloud Platform FinOps project across different usage scenarios.

## 1. Zero-Cost Operational Model

This platform is designed around a **zero ongoing cost** philosophy. Day-to-day development and testing runs entirely on local infrastructure:

- **LocalStack** emulates all required AWS services (DynamoDB, S3, SNS, SQS, Lambda, IAM) at no cost
- **Docker Compose** provides the full development stack locally (FinOps API, DynamoDB Local, Grafana)
- **GitHub Actions** runs on a public repository with unlimited free minutes
- **Terraform validate/plan** runs locally or in CI without provisioning real resources

Real AWS infrastructure is only deployed on-demand for live demonstrations and is destroyed immediately afterwards. There are no always-on resources and no monthly baseline cost.

## 2. Demo Session Cost Breakdown

A typical demo session deploys the staging environment to real AWS for approximately 2 hours.

| Resource | Specification | Hourly Cost | 2-Hour Cost |
|----------|--------------|-------------|-------------|
| ECS Fargate Task | 0.25 vCPU, 0.5 GB (t3.micro equivalent) | ~£0.008 | ~£0.016 |
| Application Load Balancer | Single ALB | ~£0.016 | ~£0.032 |
| NAT Instance | t3.micro | ~£0.008 | ~£0.016 |
| DynamoDB | PAY_PER_REQUEST mode | Negligible | <£0.001 |
| CloudWatch | Logs + metrics | Negligible | <£0.001 |
| ECR | Image storage (~100 MB) | Negligible | <£0.001 |
| S3 (Terraform state) | <1 MB stored | Negligible | <£0.001 |
| Data transfer | Minimal demo traffic | Negligible | <£0.001 |

### Total Estimated Cost: < £2 per 2-hour demo session

This estimate is conservative. Actual costs are typically well under £1 for a short demo session due to per-second billing on Fargate and ALB.

## 3. Free Tier Eligibility

The Workload Account benefits from a fresh 12-month AWS Free Tier window.

| Resource | Free Tier Allowance | Project Usage | Eligible? |
|----------|-------------------|---------------|-----------|
| EC2 t3.micro (NAT Instance) | 750 hours/month | Only during demos | ✅ Yes |
| DynamoDB (PAY_PER_REQUEST) | 25 GB storage, 25 RCU/WCU | Minimal demo data | ✅ Yes |
| S3 | 5 GB storage | <1 MB (Terraform state) | ✅ Yes |
| CloudWatch | 10 custom metrics, 5 GB logs | Within limits for demos | ✅ Yes |
| Lambda | 1M requests, 400,000 GB-seconds | Minimal during demos | ✅ Yes |
| SNS | 1M publishes | Minimal during demos | ✅ Yes |
| ECR | 500 MB storage (private) | Single image ~100 MB | ✅ Yes |
| ALB | Not included in Free Tier | Charged per hour + LCU | ❌ No |
| ECS Fargate | Not included in Free Tier | Charged per vCPU/memory/second | ❌ No |
| NAT Gateway | Not included (we use NAT Instance instead) | N/A — avoided by design | ✅ Avoided |

**Key design decision:** Using a NAT Instance (t3.micro) instead of a NAT Gateway saves ~£30/month and qualifies for Free Tier.

## 4. Full Deployment Monthly Costs (If Left Running 24/7)

For reference, here is what the platform would cost if deployed continuously — this is NOT the intended operational model.

| Resource | Monthly Cost (24/7) |
|----------|-------------------|
| ECS Fargate (0.25 vCPU, 0.5 GB) | ~£6.00 |
| Application Load Balancer | ~£12.00 |
| NAT Instance (t3.micro) | ~£6.00 (Free Tier) |
| DynamoDB (PAY_PER_REQUEST) | ~£0.50 |
| CloudWatch (logs + metrics) | ~£3.00 |
| ECR (image storage) | ~£0.10 |
| S3 (state files) | <£0.01 |
| **Total** | **~£28/month** |

This comparison highlights why the on-demand demo model is essential. The demo approach costs under £2 total versus £28/month for always-on resources.

## 5. Cost Safety Nets

Multiple mechanisms prevent accidental spend:

| Safety Net | Description | Trigger |
|-----------|-------------|---------|
| 4-hour timeout alert | SNS notification if demo infrastructure has been running for 4+ hours | EventBridge scheduled rule |
| Auto-teardown | `terraform destroy` triggered after demo workflow timeout | GitHub Actions workflow step |
| AWS Budget alerts | Notifications at 50%, 80%, and 100% of monthly spend limit | AWS Budgets (configured at £10/month) |
| Cost Anomaly Detection | ML-based alerts for unexpected spending patterns | AWS Cost Anomaly Detection |
| Remediation Lambda | Scales non-prod ECS services to zero outside business hours | EventBridge cron (18:00 UTC weekdays, all weekends) |
| Orphaned Resource Scanner | Daily scan for unattached EBS volumes, unused Elastic IPs, idle ALBs | EventBridge daily schedule |

### Recommended Workflow

1. Run `gh workflow run demo.yml` to spin up the demo environment
2. Demonstrate the live system (ALB URL, CloudWatch dashboards, API endpoints)
3. The workflow automatically tears down after completion
4. If manual teardown is needed: `cd infrastructure && terraform destroy -var-file=environments/staging/terraform.tfvars`
5. Budget alerts provide a final safety net if any resources are accidentally left running
