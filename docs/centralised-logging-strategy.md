# Centralised Logging Strategy

## Overview

This document describes the logging architecture for the Cloud Platform FinOps project. Logs are collected from multiple sources across the multi-account AWS Organizations structure, providing a unified view of API activity, network traffic, and application behaviour.

## Architecture Diagram

```
┌─────────────────────────────────────────────────────────────┐
│                     Management Account                       │
│                                                             │
│  ┌─────────────────────────────────────────────────────┐   │
│  │           S3: CloudTrail Logs Bucket                 │   │
│  │  (cloud-platform-finops-cloudtrail-{account-id})     │   │
│  │                                                     │   │
│  │  • Organization-wide API activity                   │   │
│  │  • 365-day retention, transition to IA at 90 days   │   │
│  │  • Server-side encryption (AES-256)                 │   │
│  │  • Log file integrity validation enabled            │   │
│  └─────────────────────────────────────────────────────┘   │
│                          ▲                                   │
│                          │ (CloudTrail writes)               │
│                          │                                   │
│  ┌───────────────────────┴─────────────────────────────┐   │
│  │     CloudTrail: Organization Trail                  │   │
│  │     (cloud-platform-finops-org-trail)               │   │
│  │                                                     │   │
│  │  • is_organization_trail = true                     │   │
│  │  • Multi-region enabled                             │   │
│  │  • Global service events included                   │   │
│  │  • Log file validation enabled                      │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                             │
└─────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────┐
│                     Workload Account                         │
│                                                             │
│  ┌──────────────────────────────┐  ┌────────────────────┐  │
│  │  CloudWatch Logs             │  │  CloudWatch Logs    │  │
│  │  /aws/vpc/flow-logs          │  │  /ecs/finops-api    │  │
│  │                              │  │  /aws/lambda/*      │  │
│  │  • VPC Flow Logs             │  │                     │  │
│  │  • Network traffic metadata  │  │  • Application logs │  │
│  │  • 30-day retention          │  │  • Structured JSON  │  │
│  └──────────────────────────────┘  │  • 30-day retention │  │
│                                    └────────────────────┘   │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

## Log Sources

### 1. CloudTrail — Organisation Trail

**Source:** All accounts in the AWS Organization  
**Destination:** S3 bucket in the Management Account  
**Implementation:** `infrastructure/modules/organizations/logging.tf`

The organisation-level CloudTrail trail captures API activity across all member accounts. This provides a single, tamper-evident audit log for:

- IAM role assumptions and credential usage
- Resource creation, modification, and deletion
- Console sign-in events
- Service-linked role activity

**Configuration:**
- `is_organization_trail = true` — captures events from all accounts
- `is_multi_region_trail = true` — captures activity in all regions
- `enable_log_file_validation = true` — digest files for tamper detection
- `include_global_service_events = true` — IAM, STS, CloudFront events

**Retention:**
- Logs stored in S3 with versioning enabled
- Transition to Standard-IA after 90 days
- Expiry after 365 days

**Protection:**
- SCP prevents member accounts from disabling or modifying the trail
- S3 bucket blocks all public access
- Server-side encryption with AES-256

### 2. VPC Flow Logs

**Source:** VPC in the Workload Account  
**Destination:** CloudWatch Logs in the Workload Account  
**Implementation:** `infrastructure/modules/network/main.tf` (network module)

VPC Flow Logs capture IP traffic metadata for all network interfaces within the VPC:

- Accepted and rejected traffic
- Source and destination IPs/ports
- Protocol, bytes, and packets

**Configuration:**
- Log group: `/aws/vpc/flow-logs`
- Traffic type: ALL (accepted + rejected)
- Retention: 30 days
- IAM role with `logs:CreateLogGroup`, `logs:CreateLogStream`, `logs:PutLogEvents` permissions

**Use Cases:**
- Troubleshooting network connectivity issues
- Identifying unexpected traffic patterns
- Security incident investigation
- Verifying security group effectiveness

### 3. Application Logs (ECS Tasks)

**Source:** ECS Fargate tasks running the FinOps API  
**Destination:** CloudWatch Logs in the Workload Account  
**Implementation:** `infrastructure/modules/monitoring/main.tf` (monitoring module)

The FinOps API emits structured JSON logs using Pino logger. The ECS task definition configures the `awslogs` log driver to ship container stdout/stderr to CloudWatch.

**Log Groups:**
- `/ecs/finops-api` — FinOps Dashboard API container logs
- `/aws/lambda/remediation` — Remediation Lambda execution logs
- `/aws/lambda/scanner` — Orphaned Resource Scanner execution logs
- `/aws/lambda/reporter` — Cost Report Generator execution logs

**Log Format (Application):**
```json
{
  "timestamp": "2024-01-15T10:30:00.000Z",
  "level": "info",
  "requestId": "abc-123-def",
  "message": "GET /costs/summary completed",
  "duration": 45,
  "statusCode": 200
}
```

**Configuration:**
- Retention: 30 days (cost-optimised for portfolio project)
- All log groups defined as Terraform resources in the monitoring module

### 4. Lambda Function Logs

**Source:** Lambda functions (Remediation, Scanner, Reporter)  
**Destination:** CloudWatch Logs in the Workload Account  
**Implementation:** Automatically created by Lambda service; retention managed by monitoring module

Each Lambda function writes to its own CloudWatch log group. Logs include:
- Function invocation start/end
- Structured application output
- Error traces and timeouts
- Cold start indicators

## Cross-Account Log Aggregation Pattern

For production-grade deployments, logs from the Workload Account can be aggregated to a central logging account (or the Management Account) using CloudWatch cross-account log subscriptions. This section describes the pattern for future implementation.

### Architecture

```
┌───────────────┐         ┌──────────────────────────────────┐
│ Workload Acct │         │  Management / Central Log Acct   │
│               │         │                                   │
│  CloudWatch   │────────▶│  Kinesis Data Firehose            │
│  Log Groups   │ subscription │    │                         │
│               │  filter      │    ▼                         │
│               │         │  S3 Bucket (long-term archive)    │
│               │         │    │                              │
│               │         │    ▼                              │
│               │         │  OpenSearch / Athena (query)      │
└───────────────┘         └──────────────────────────────────┘
```

### Implementation Steps (Future)

1. **Create a destination in the central account:**
   - Kinesis Data Firehose delivery stream in the Management Account
   - S3 bucket for long-term log archive
   - IAM role that the Firehose can assume to write to S3

2. **Create a CloudWatch Logs destination:**
   ```hcl
   resource "aws_cloudwatch_log_destination" "central" {
     name       = "central-log-aggregation"
     role_arn   = aws_iam_role.cloudwatch_to_firehose.arn
     target_arn = aws_kinesis_firehose_delivery_stream.logs.arn
   }
   ```

3. **Set a destination policy allowing the Workload Account:**
   ```hcl
   resource "aws_cloudwatch_log_destination_policy" "central" {
     destination_name = aws_cloudwatch_log_destination.central.name
     access_policy = jsonencode({
       Version = "2012-10-17"
       Statement = [{
         Effect    = "Allow"
         Principal = { AWS = var.workload_account_id }
         Action    = "logs:PutSubscriptionFilter"
         Resource  = aws_cloudwatch_log_destination.central.arn
       }]
     })
   }
   ```

4. **Create subscription filters in the Workload Account:**
   ```hcl
   resource "aws_cloudwatch_log_subscription_filter" "to_central" {
     for_each = toset([
       "/ecs/finops-api",
       "/aws/lambda/remediation",
       "/aws/lambda/scanner",
       "/aws/lambda/reporter",
       "/aws/vpc/flow-logs"
     ])

     name            = "central-${replace(each.key, "/", "-")}"
     log_group_name  = each.key
     filter_pattern  = ""  # Forward all logs
     destination_arn = "arn:aws:logs:eu-west-2:${var.management_account_id}:destination:central-log-aggregation"
   }
   ```

5. **Query centralised logs:**
   - Use Amazon Athena with a Glue crawler on the S3 archive for ad-hoc queries
   - Or deploy OpenSearch Service for real-time dashboards and alerting

### Why This Pattern?

| Benefit | Description |
|---------|-------------|
| Single pane of glass | All logs queryable from one account |
| Tamper resistance | Workload accounts cannot delete centralised logs |
| Cost efficiency | Long-term archival in S3 with lifecycle rules |
| Compliance | Meets audit requirements for log retention and integrity |
| Scalability | Firehose handles variable throughput without provisioning |

## Summary Table

| Log Source | Destination | Retention | Account |
|-----------|-------------|-----------|---------|
| CloudTrail (Org) | S3 bucket | 365 days | Management |
| VPC Flow Logs | CloudWatch Logs | 30 days | Workload |
| ECS Application Logs | CloudWatch Logs | 30 days | Workload |
| Lambda Execution Logs | CloudWatch Logs | 30 days | Workload |
| (Future) Aggregated Logs | S3 via Firehose | Configurable | Management |

## Related Resources

- **Terraform:** `infrastructure/modules/organizations/logging.tf` — CloudTrail + S3 bucket
- **Terraform:** `infrastructure/modules/network/main.tf` — VPC Flow Logs
- **Terraform:** `infrastructure/modules/monitoring/main.tf` — CloudWatch log groups and retention
- **SCP:** `DenyCloudTrailDisable` — prevents member accounts from tampering with the trail
- **Design:** See Architecture section in `design.md` for system topology
