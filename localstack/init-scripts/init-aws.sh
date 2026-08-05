#!/usr/bin/env bash
# init-aws.sh — LocalStack ready hook: provisions AWS resources on startup.
# This script is mounted into /etc/localstack/init/ready.d/ and runs automatically
# once LocalStack services are available.
#
# Creates:
#   - S3 bucket for Terraform state (versioned)
#   - DynamoDB tables (CostData, ScanResults, Recommendations, TF state lock)
#   - SNS topics (infrastructure-events, deployment-status, cost-alerts)
#   - SQS dead-letter queue for Lambda failures
#   - CloudWatch log groups for application and Lambda logs

set -euo pipefail

ENDPOINT="http://localhost:4566"
REGION="eu-west-2"
AWS="aws --endpoint-url=$ENDPOINT --region $REGION"

echo "========================================="
echo " LocalStack Init: Provisioning Resources"
echo "========================================="

# --- S3 Bucket for Terraform State ---
echo ""
echo "📦 Creating S3 bucket for Terraform state..."
$AWS s3 mb s3://cloud-platform-finops-tfstate 2>/dev/null || echo "  (bucket already exists)"

echo "  Enabling versioning on tfstate bucket..."
$AWS s3api put-bucket-versioning \
  --bucket cloud-platform-finops-tfstate \
  --versioning-configuration Status=Enabled

# --- DynamoDB Tables ---
echo ""
echo "📦 Creating DynamoDB tables..."

echo "  → CostData table..."
$AWS dynamodb create-table \
  --table-name cloud-platform-finops-dev-cost-data \
  --attribute-definitions \
    AttributeName=PK,AttributeType=S \
    AttributeName=SK,AttributeType=S \
  --key-schema \
    AttributeName=PK,KeyType=HASH \
    AttributeName=SK,KeyType=RANGE \
  --billing-mode PAY_PER_REQUEST \
  --tags Key=environment,Value=dev Key=project,Value=cloud-platform-finops \
  2>/dev/null || echo "    (table already exists)"

echo "  → ScanResults table..."
$AWS dynamodb create-table \
  --table-name cloud-platform-finops-dev-scan-results \
  --attribute-definitions \
    AttributeName=PK,AttributeType=S \
    AttributeName=SK,AttributeType=S \
  --key-schema \
    AttributeName=PK,KeyType=HASH \
    AttributeName=SK,KeyType=RANGE \
  --billing-mode PAY_PER_REQUEST \
  --tags Key=environment,Value=dev Key=project,Value=cloud-platform-finops \
  2>/dev/null || echo "    (table already exists)"

echo "  → Recommendations table..."
$AWS dynamodb create-table \
  --table-name cloud-platform-finops-dev-recommendations \
  --attribute-definitions \
    AttributeName=PK,AttributeType=S \
    AttributeName=SK,AttributeType=S \
  --key-schema \
    AttributeName=PK,KeyType=HASH \
    AttributeName=SK,KeyType=RANGE \
  --billing-mode PAY_PER_REQUEST \
  --tags Key=environment,Value=dev Key=project,Value=cloud-platform-finops \
  2>/dev/null || echo "    (table already exists)"

echo "  → Terraform state lock table..."
$AWS dynamodb create-table \
  --table-name cloud-platform-finops-tfstate-lock \
  --attribute-definitions \
    AttributeName=LockID,AttributeType=S \
  --key-schema \
    AttributeName=LockID,KeyType=HASH \
  --billing-mode PAY_PER_REQUEST \
  2>/dev/null || echo "    (table already exists)"

# --- SNS Topics ---
echo ""
echo "📢 Creating SNS topics..."

echo "  → infrastructure-events..."
$AWS sns create-topic --name infrastructure-events 2>/dev/null || true

echo "  → deployment-status..."
$AWS sns create-topic --name deployment-status 2>/dev/null || true

echo "  → cost-alerts..."
$AWS sns create-topic --name cost-alerts 2>/dev/null || true

# --- SQS Dead-Letter Queue ---
echo ""
echo "📬 Creating SQS dead-letter queue..."

$AWS sqs create-queue --queue-name finops-lambda-dlq 2>/dev/null || echo "  (queue already exists)"

# --- CloudWatch Log Groups ---
echo ""
echo "📊 Creating CloudWatch log groups..."

echo "  → /ecs/finops-api..."
$AWS logs create-log-group --log-group-name /ecs/finops-api 2>/dev/null || echo "    (log group already exists)"

echo "  → /aws/lambda/remediation..."
$AWS logs create-log-group --log-group-name /aws/lambda/remediation 2>/dev/null || echo "    (log group already exists)"

echo "  → /aws/lambda/scanner..."
$AWS logs create-log-group --log-group-name /aws/lambda/scanner 2>/dev/null || echo "    (log group already exists)"

echo "  → /aws/lambda/reporter..."
$AWS logs create-log-group --log-group-name /aws/lambda/reporter 2>/dev/null || echo "    (log group already exists)"

# --- Secrets Manager ---
echo ""
echo "🔐 Creating Secrets Manager secrets..."

$AWS secretsmanager create-secret \
  --name cloud-platform-finops/dev/api-config \
  --secret-string '{"SLACK_WEBHOOK_URL":"https://hooks.slack.com/services/EXAMPLE","NOTIFICATION_EMAIL":"dev@example.com"}' \
  2>/dev/null || echo "  (secret already exists)"

# --- Summary ---
echo ""
echo "========================================="
echo " LocalStack Init Complete!"
echo "========================================="
echo ""
echo "Resources created:"
echo "  S3:             s3://cloud-platform-finops-tfstate"
echo "  DynamoDB:       cloud-platform-finops-dev-cost-data"
echo "  DynamoDB:       cloud-platform-finops-dev-scan-results"
echo "  DynamoDB:       cloud-platform-finops-dev-recommendations"
echo "  DynamoDB:       cloud-platform-finops-tfstate-lock"
echo "  SNS:            infrastructure-events"
echo "  SNS:            deployment-status"
echo "  SNS:            cost-alerts"
echo "  SQS:            finops-lambda-dlq"
echo "  CloudWatch:     /ecs/finops-api"
echo "  CloudWatch:     /aws/lambda/remediation"
echo "  CloudWatch:     /aws/lambda/scanner"
echo "  CloudWatch:     /aws/lambda/reporter"
echo "  SecretsManager: cloud-platform-finops/dev/api-config"
echo ""
