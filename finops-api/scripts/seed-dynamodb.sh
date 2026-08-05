#!/usr/bin/env bash
# seed-dynamodb.sh — Populate DynamoDB Local with sample data for local development.
# Requires: aws cli v2
#
# Usage:
#   ./scripts/seed-dynamodb.sh
#
# This script:
#   1. Waits for DynamoDB Local to be healthy
#   2. Creates the three tables (CostData, ScanResults, Recommendations)
#   3. Inserts sample records matching the design doc data models

set -euo pipefail

ENDPOINT="http://localhost:8000"
REGION="eu-west-2"
AWS_OPTS="--endpoint-url $ENDPOINT --region $REGION"

echo "⏳ Waiting for DynamoDB Local to be ready..."
for i in $(seq 1 30); do
  if curl -sf "$ENDPOINT/shell/" > /dev/null 2>&1; then
    echo "✅ DynamoDB Local is ready."
    break
  fi
  if [ "$i" -eq 30 ]; then
    echo "❌ DynamoDB Local did not become ready within 30 seconds."
    exit 1
  fi
  sleep 1
done

# --- Create Tables ---

echo "📦 Creating CostData table..."
aws dynamodb create-table $AWS_OPTS \
  --table-name finops-cost-data \
  --attribute-definitions \
    AttributeName=PK,AttributeType=S \
    AttributeName=SK,AttributeType=S \
  --key-schema \
    AttributeName=PK,KeyType=HASH \
    AttributeName=SK,KeyType=RANGE \
  --billing-mode PAY_PER_REQUEST \
  2>/dev/null || echo "  (table may already exist)"

echo "📦 Creating ScanResults table..."
aws dynamodb create-table $AWS_OPTS \
  --table-name finops-scan-results \
  --attribute-definitions \
    AttributeName=PK,AttributeType=S \
    AttributeName=SK,AttributeType=S \
  --key-schema \
    AttributeName=PK,KeyType=HASH \
    AttributeName=SK,KeyType=RANGE \
  --billing-mode PAY_PER_REQUEST \
  2>/dev/null || echo "  (table may already exist)"

echo "📦 Creating Recommendations table..."
aws dynamodb create-table $AWS_OPTS \
  --table-name finops-recommendations \
  --attribute-definitions \
    AttributeName=PK,AttributeType=S \
    AttributeName=SK,AttributeType=S \
  --key-schema \
    AttributeName=PK,KeyType=HASH \
    AttributeName=SK,KeyType=RANGE \
  --billing-mode PAY_PER_REQUEST \
  2>/dev/null || echo "  (table may already exist)"

echo ""
echo "📝 Inserting sample CostData records..."

aws dynamodb put-item $AWS_OPTS \
  --table-name finops-cost-data \
  --item '{
    "PK": {"S": "COST#2024-01"},
    "SK": {"S": "ENV#dev#SVC#ecs"},
    "amount": {"N": "3.20"},
    "currency": {"S": "GBP"},
    "environment": {"S": "dev"},
    "service": {"S": "ecs"},
    "period": {"S": "2024-01"},
    "updatedAt": {"S": "2024-01-31T23:59:00Z"}
  }'

aws dynamodb put-item $AWS_OPTS \
  --table-name finops-cost-data \
  --item '{
    "PK": {"S": "COST#2024-01"},
    "SK": {"S": "ENV#staging#SVC#ecs"},
    "amount": {"N": "4.10"},
    "currency": {"S": "GBP"},
    "environment": {"S": "staging"},
    "service": {"S": "ecs"},
    "period": {"S": "2024-01"},
    "updatedAt": {"S": "2024-01-31T23:59:00Z"}
  }'

aws dynamodb put-item $AWS_OPTS \
  --table-name finops-cost-data \
  --item '{
    "PK": {"S": "COST#2024-01"},
    "SK": {"S": "ENV#production#SVC#ecs"},
    "amount": {"N": "5.20"},
    "currency": {"S": "GBP"},
    "environment": {"S": "production"},
    "service": {"S": "ecs"},
    "period": {"S": "2024-01"},
    "updatedAt": {"S": "2024-01-31T23:59:00Z"}
  }'

aws dynamodb put-item $AWS_OPTS \
  --table-name finops-cost-data \
  --item '{
    "PK": {"S": "COST#2024-01"},
    "SK": {"S": "ENV#production#SVC#dynamodb"},
    "amount": {"N": "0.50"},
    "currency": {"S": "GBP"},
    "environment": {"S": "production"},
    "service": {"S": "dynamodb"},
    "period": {"S": "2024-01"},
    "updatedAt": {"S": "2024-01-31T23:59:00Z"}
  }'

echo "📝 Inserting sample ScanResults records..."

aws dynamodb put-item $AWS_OPTS \
  --table-name finops-scan-results \
  --item '{
    "PK": {"S": "SCAN#orphaned-resources"},
    "SK": {"S": "TS#2024-01-15T08:00:00Z"},
    "resources": {"L": [
      {"M": {
        "resourceId": {"S": "vol-0123456789abcdef0"},
        "resourceType": {"S": "ebs-volume"},
        "region": {"S": "eu-west-2"},
        "estimatedMonthlyCost": {"N": "2.40"},
        "reason": {"S": "Unattached for 30+ days"}
      }},
      {"M": {
        "resourceId": {"S": "eipalloc-0abcdef1234567890"},
        "resourceType": {"S": "elastic-ip"},
        "region": {"S": "eu-west-2"},
        "estimatedMonthlyCost": {"N": "3.60"},
        "reason": {"S": "Not associated with any instance"}
      }}
    ]},
    "totalEstimatedCost": {"N": "6.00"},
    "scanTimestamp": {"S": "2024-01-15T08:00:00Z"}
  }'

echo "📝 Inserting sample Recommendations records..."

aws dynamodb put-item $AWS_OPTS \
  --table-name finops-recommendations \
  --item '{
    "PK": {"S": "REC#scheduling"},
    "SK": {"S": "RES#ecs-service/finops-api-dev"},
    "type": {"S": "scheduling"},
    "resourceId": {"S": "ecs-service/finops-api-dev"},
    "resourceType": {"S": "ecs-service"},
    "action": {"S": "Scale to 0 outside business hours"},
    "estimatedMonthlySavings": {"N": "8.50"},
    "confidence": {"S": "high"},
    "createdAt": {"S": "2024-01-15T10:00:00Z"}
  }'

aws dynamodb put-item $AWS_OPTS \
  --table-name finops-recommendations \
  --item '{
    "PK": {"S": "REC#deletion"},
    "SK": {"S": "RES#vol-0123456789abcdef0"},
    "type": {"S": "deletion"},
    "resourceId": {"S": "vol-0123456789abcdef0"},
    "resourceType": {"S": "ebs-volume"},
    "action": {"S": "Delete unattached volume"},
    "estimatedMonthlySavings": {"N": "2.40"},
    "confidence": {"S": "high"},
    "createdAt": {"S": "2024-01-15T10:00:00Z"}
  }'

aws dynamodb put-item $AWS_OPTS \
  --table-name finops-recommendations \
  --item '{
    "PK": {"S": "REC#rightsizing"},
    "SK": {"S": "RES#nat-instance-i-0abc123"},
    "type": {"S": "rightsizing"},
    "resourceId": {"S": "nat-instance-i-0abc123"},
    "resourceType": {"S": "ec2-instance"},
    "action": {"S": "Consider t3.nano if traffic permits"},
    "estimatedMonthlySavings": {"N": "3.80"},
    "confidence": {"S": "medium"},
    "createdAt": {"S": "2024-01-15T10:00:00Z"}
  }'

echo ""
echo "✅ Seed complete! Sample data inserted into all three tables."
echo ""
echo "Verify with:"
echo "  aws dynamodb scan --endpoint-url $ENDPOINT --region $REGION --table-name finops-cost-data"
echo "  aws dynamodb scan --endpoint-url $ENDPOINT --region $REGION --table-name finops-scan-results"
echo "  aws dynamodb scan --endpoint-url $ENDPOINT --region $REGION --table-name finops-recommendations"
