#!/usr/bin/env bash
# seed-data.sh — Populate DynamoDB Local with sample data for local development.
# Requires: aws cli v2, DynamoDB Local running on port 8000
#
# Usage:
#   ./scripts/seed-data.sh
#
# This script inserts sample records into CostData, ScanResults, and Recommendations
# tables using the DynamoDB Local endpoint. Tables must already exist (created by
# docker compose via the LocalStack init script or the finops-api seed-dynamodb.sh).

set -euo pipefail

ENDPOINT="http://localhost:8000"
REGION="eu-west-2"
AWS="aws dynamodb --endpoint-url $ENDPOINT --region $REGION"

COST_TABLE="cloud-platform-finops-dev-cost-data"
SCAN_TABLE="cloud-platform-finops-dev-scan-results"
REC_TABLE="cloud-platform-finops-dev-recommendations"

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

# --- Create tables if they don't exist (for standalone usage) ---
echo ""
echo "📦 Ensuring tables exist..."

$AWS create-table \
  --table-name "$COST_TABLE" \
  --attribute-definitions \
    AttributeName=PK,AttributeType=S \
    AttributeName=SK,AttributeType=S \
  --key-schema \
    AttributeName=PK,KeyType=HASH \
    AttributeName=SK,KeyType=RANGE \
  --billing-mode PAY_PER_REQUEST \
  2>/dev/null || echo "  $COST_TABLE already exists"

$AWS create-table \
  --table-name "$SCAN_TABLE" \
  --attribute-definitions \
    AttributeName=PK,AttributeType=S \
    AttributeName=SK,AttributeType=S \
  --key-schema \
    AttributeName=PK,KeyType=HASH \
    AttributeName=SK,KeyType=RANGE \
  --billing-mode PAY_PER_REQUEST \
  2>/dev/null || echo "  $SCAN_TABLE already exists"

$AWS create-table \
  --table-name "$REC_TABLE" \
  --attribute-definitions \
    AttributeName=PK,AttributeType=S \
    AttributeName=SK,AttributeType=S \
  --key-schema \
    AttributeName=PK,KeyType=HASH \
    AttributeName=SK,KeyType=RANGE \
  --billing-mode PAY_PER_REQUEST \
  2>/dev/null || echo "  $REC_TABLE already exists"

# --- Seed CostData ---
echo ""
echo "📝 Inserting sample CostData records..."

$AWS put-item --table-name "$COST_TABLE" --item '{
  "PK": {"S": "COST#2024-01"},
  "SK": {"S": "ENV#dev#SVC#ecs"},
  "amount": {"N": "3.20"},
  "currency": {"S": "GBP"},
  "environment": {"S": "dev"},
  "service": {"S": "ecs"},
  "period": {"S": "2024-01"},
  "updatedAt": {"S": "2024-01-31T23:59:00Z"}
}'

$AWS put-item --table-name "$COST_TABLE" --item '{
  "PK": {"S": "COST#2024-01"},
  "SK": {"S": "ENV#staging#SVC#ecs"},
  "amount": {"N": "4.10"},
  "currency": {"S": "GBP"},
  "environment": {"S": "staging"},
  "service": {"S": "ecs"},
  "period": {"S": "2024-01"},
  "updatedAt": {"S": "2024-01-31T23:59:00Z"}
}'

$AWS put-item --table-name "$COST_TABLE" --item '{
  "PK": {"S": "COST#2024-01"},
  "SK": {"S": "ENV#production#SVC#ecs"},
  "amount": {"N": "5.20"},
  "currency": {"S": "GBP"},
  "environment": {"S": "production"},
  "service": {"S": "ecs"},
  "period": {"S": "2024-01"},
  "updatedAt": {"S": "2024-01-31T23:59:00Z"}
}'

$AWS put-item --table-name "$COST_TABLE" --item '{
  "PK": {"S": "COST#2024-01"},
  "SK": {"S": "ENV#production#SVC#dynamodb"},
  "amount": {"N": "0.50"},
  "currency": {"S": "GBP"},
  "environment": {"S": "production"},
  "service": {"S": "dynamodb"},
  "period": {"S": "2024-01"},
  "updatedAt": {"S": "2024-01-31T23:59:00Z"}
}'

$AWS put-item --table-name "$COST_TABLE" --item '{
  "PK": {"S": "COST#2024-01"},
  "SK": {"S": "ENV#dev#SVC#alb"},
  "amount": {"N": "2.80"},
  "currency": {"S": "GBP"},
  "environment": {"S": "dev"},
  "service": {"S": "alb"},
  "period": {"S": "2024-01"},
  "updatedAt": {"S": "2024-01-31T23:59:00Z"}
}'

# --- Seed ScanResults ---
echo "📝 Inserting sample ScanResults records..."

$AWS put-item --table-name "$SCAN_TABLE" --item '{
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
    }},
    {"M": {
      "resourceId": {"S": "arn:aws:elasticloadbalancing:eu-west-2:123456789012:loadbalancer/app/idle-alb/abc123"},
      "resourceType": {"S": "alb"},
      "region": {"S": "eu-west-2"},
      "estimatedMonthlyCost": {"N": "16.20"},
      "reason": {"S": "Zero requests in last 14 days"}
    }}
  ]},
  "totalEstimatedCost": {"N": "22.20"},
  "scanTimestamp": {"S": "2024-01-15T08:00:00Z"}
}'

$AWS put-item --table-name "$SCAN_TABLE" --item '{
  "PK": {"S": "SCAN#orphaned-resources"},
  "SK": {"S": "TS#2024-01-14T08:00:00Z"},
  "resources": {"L": [
    {"M": {
      "resourceId": {"S": "vol-0123456789abcdef0"},
      "resourceType": {"S": "ebs-volume"},
      "region": {"S": "eu-west-2"},
      "estimatedMonthlyCost": {"N": "2.40"},
      "reason": {"S": "Unattached for 29+ days"}
    }}
  ]},
  "totalEstimatedCost": {"N": "2.40"},
  "scanTimestamp": {"S": "2024-01-14T08:00:00Z"}
}'

# --- Seed Recommendations ---
echo "📝 Inserting sample Recommendations records..."

$AWS put-item --table-name "$REC_TABLE" --item '{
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

$AWS put-item --table-name "$REC_TABLE" --item '{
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

$AWS put-item --table-name "$REC_TABLE" --item '{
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

$AWS put-item --table-name "$REC_TABLE" --item '{
  "PK": {"S": "REC#scheduling"},
  "SK": {"S": "RES#ecs-service/finops-api-staging"},
  "type": {"S": "scheduling"},
  "resourceId": {"S": "ecs-service/finops-api-staging"},
  "resourceType": {"S": "ecs-service"},
  "action": {"S": "Scale to 0 outside business hours"},
  "estimatedMonthlySavings": {"N": "6.20"},
  "confidence": {"S": "high"},
  "createdAt": {"S": "2024-01-15T10:00:00Z"}
}'

# --- Summary ---
echo ""
echo "✅ Seed complete! Sample data inserted into all three tables."
echo ""
echo "Verify with:"
echo "  aws dynamodb scan --endpoint-url $ENDPOINT --region $REGION --table-name $COST_TABLE"
echo "  aws dynamodb scan --endpoint-url $ENDPOINT --region $REGION --table-name $SCAN_TABLE"
echo "  aws dynamodb scan --endpoint-url $ENDPOINT --region $REGION --table-name $REC_TABLE"
