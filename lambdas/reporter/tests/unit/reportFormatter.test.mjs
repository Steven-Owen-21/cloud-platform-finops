import { describe, it, expect } from 'vitest';
import { formatEmailReport, formatSlackReport } from '../../src/reportFormatter.mjs';

const sampleCostData = {
  total: 18.00,
  byEnvironment: { production: 10.50, dev: 7.50 },
  byService: { 'Amazon EC2': 15.70, 'Amazon DynamoDB': 2.30 },
  period: '2024-01',
};

describe('reportFormatter', () => {
  describe('formatEmailReport', () => {
    it('should include the period in the header', () => {
      const report = formatEmailReport(sampleCostData);
      expect(report).toContain('2024-01');
    });

    it('should include the total spend in GBP', () => {
      const report = formatEmailReport(sampleCostData);
      expect(report).toContain('£18.00');
    });

    it('should include all environments', () => {
      const report = formatEmailReport(sampleCostData);
      expect(report).toContain('production');
      expect(report).toContain('dev');
    });

    it('should include all services', () => {
      const report = formatEmailReport(sampleCostData);
      expect(report).toContain('Amazon EC2');
      expect(report).toContain('Amazon DynamoDB');
    });

    it('should include environment amounts in GBP', () => {
      const report = formatEmailReport(sampleCostData);
      expect(report).toContain('£10.50');
      expect(report).toContain('£7.50');
    });

    it('should include service amounts in GBP', () => {
      const report = formatEmailReport(sampleCostData);
      expect(report).toContain('£15.70');
      expect(report).toContain('£2.30');
    });
  });

  describe('formatSlackReport', () => {
    it('should return a blocks structure', () => {
      const result = formatSlackReport(sampleCostData);
      expect(result).toHaveProperty('blocks');
      expect(Array.isArray(result.blocks)).toBe(true);
    });

    it('should include a header block with the period', () => {
      const result = formatSlackReport(sampleCostData);
      const header = result.blocks.find(b => b.type === 'header');
      expect(header).toBeDefined();
      expect(header.text.text).toContain('2024-01');
    });

    it('should include total spend in GBP', () => {
      const result = formatSlackReport(sampleCostData);
      const totalSection = result.blocks.find(
        b => b.type === 'section' && b.text.text.includes('Total Spend')
      );
      expect(totalSection).toBeDefined();
      expect(totalSection.text.text).toContain('£18.00');
    });

    it('should include environment breakdown', () => {
      const result = formatSlackReport(sampleCostData);
      const envSection = result.blocks.find(
        b => b.type === 'section' && b.text.text.includes('Cost by Environment')
      );
      expect(envSection).toBeDefined();
      expect(envSection.text.text).toContain('production');
      expect(envSection.text.text).toContain('dev');
    });

    it('should include service breakdown', () => {
      const result = formatSlackReport(sampleCostData);
      const svcSection = result.blocks.find(
        b => b.type === 'section' && b.text.text.includes('Cost by Service')
      );
      expect(svcSection).toBeDefined();
      expect(svcSection.text.text).toContain('Amazon EC2');
      expect(svcSection.text.text).toContain('Amazon DynamoDB');
    });
  });
});
