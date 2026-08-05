/**
 * Environment configuration for the FinOps Dashboard API.
 * Reads from environment variables with sensible defaults.
 */

const config = {
  port: parseInt(process.env.PORT, 10) || 3000,
  nodeEnv: process.env.NODE_ENV || 'development',
  awsRegion: process.env.AWS_REGION || 'eu-west-2',
  logLevel: process.env.LOG_LEVEL || 'info',
  dynamodb: {
    tableCostData: process.env.DYNAMODB_TABLE_COST_DATA || 'finops-cost-data',
    tableScanResults: process.env.DYNAMODB_TABLE_SCAN_RESULTS || 'finops-scan-results',
    tableRecommendations: process.env.DYNAMODB_TABLE_RECOMMENDATIONS || 'finops-recommendations'
  }
};

export default config;
