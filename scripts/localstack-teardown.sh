#!/usr/bin/env bash
# =============================================================================
# localstack-teardown.sh
# Destroys Terraform-provisioned resources from LocalStack.
# Cleans up the override file and .localstack working directory.
#
# Usage:
#   chmod +x scripts/localstack-teardown.sh   # (first time only)
#   ./scripts/localstack-teardown.sh
#
# Requirements: 4.10, 5.2
# =============================================================================

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
INFRA_DIR="${PROJECT_ROOT}/infrastructure"
LOCALSTACK_DIR="${INFRA_DIR}/.localstack"

echo "=== LocalStack Teardown ==="

# ---------------------------------------------------------------------------
# Export AWS endpoint overrides for LocalStack
# ---------------------------------------------------------------------------
export AWS_ENDPOINT_URL="http://localhost:4566"
export AWS_ACCESS_KEY_ID="test"
export AWS_SECRET_ACCESS_KEY="test"
export AWS_DEFAULT_REGION="eu-west-2"

# ---------------------------------------------------------------------------
# Destroy Terraform resources
# ---------------------------------------------------------------------------
if [ -d "${LOCALSTACK_DIR}" ] && [ -f "${LOCALSTACK_DIR}/main.tf" ]; then
  echo "Destroying LocalStack resources..."
  cd "${LOCALSTACK_DIR}"
  terraform destroy -auto-approve -input=false 2>/dev/null || true
  echo "Terraform destroy complete."
else
  echo "No LocalStack Terraform state found — skipping destroy."
fi

# ---------------------------------------------------------------------------
# Clean up generated files
# ---------------------------------------------------------------------------
echo "Cleaning up generated files..."

# Remove the LocalStack working directory
if [ -d "${LOCALSTACK_DIR}" ]; then
  rm -rf "${LOCALSTACK_DIR}"
  echo "  Removed ${LOCALSTACK_DIR}"
fi

# Remove the override file (if it exists from an older approach)
OVERRIDE_FILE="${INFRA_DIR}/localstack_override.tf"
if [ -f "${OVERRIDE_FILE}" ]; then
  rm -f "${OVERRIDE_FILE}"
  echo "  Removed ${OVERRIDE_FILE}"
fi

echo ""
echo "=== LocalStack Teardown Complete ==="
