import { describe, expect, it } from 'vitest';
import { buildQueryParams, toCamelCaseDeep, toSnakeCaseDeep } from './client';

describe('API client mappers & query builders', () => {
  describe('toCamelCaseDeep', () => {
    it('recursively converts snake_case keys across nested objects and arrays', () => {
      const payload = {
        load_plan_id: 42,
        vehicle_plate: 'NL-101-HL',
        left_right_balance: {
          left_kg: 1200,
          right_kg: 1200,
          left_percent: 50,
          right_percent: 50,
        },
        bay_items: [
          { freight_unit_id: 10, max_weight_kg: 2200, is_overloaded: false },
          { freight_unit_id: 11, max_weight_kg: 2400, is_overloaded: true },
        ],
      };

      expect(toCamelCaseDeep(payload)).toEqual({
        loadPlanId: 42,
        vehiclePlate: 'NL-101-HL',
        leftRightBalance: {
          leftKg: 1200,
          rightKg: 1200,
          leftPercent: 50,
          rightPercent: 50,
        },
        bayItems: [
          { freightUnitId: 10, maxWeightKg: 2200, isOverloaded: false },
          { freightUnitId: 11, maxWeightKg: 2400, isOverloaded: true },
        ],
      });
    });

    it('preserves primitives, null, and Date instances untouched', () => {
      const createdAt = new Date('2026-12-16T01:00:00Z');
      expect(toCamelCaseDeep(null)).toBeNull();
      expect(toCamelCaseDeep('plain_string')).toBe('plain_string');
      expect(toCamelCaseDeep(123)).toBe(123);
      expect(toCamelCaseDeep({ recorded_at: createdAt })).toEqual({
        recordedAt: createdAt,
      });
    });
  });

  describe('toSnakeCaseDeep', () => {
    it('converts camelCase keys to snake_case and strips undefined values', () => {
      const input = {
        vehicleId: 7,
        capacityKg: 26000,
        unusedField: undefined,
        nestedConfig: { syncIntervalMinutes: 30 },
      };

      expect(toSnakeCaseDeep(input)).toEqual({
        vehicle_id: 7,
        capacity_kg: 26000,
        nested_config: { sync_interval_minutes: 30 },
      });
    });

    it('passes FormData instances through untouched', () => {
      const formData = new FormData();
      formData.append('name', 'BOL.pdf');
      expect(toSnakeCaseDeep(formData)).toBe(formData);
    });
  });

  describe('buildQueryParams', () => {
    it('formats Laravel QueryFilter params and skips empty/all/null filters', () => {
      const query = buildQueryParams({
        q: '  Rotterdam  ',
        sort: '-created_at',
        page: 2,
        perPage: 25,
        filter: {
          status: 'in_transit',
          licenseStatus: 'expiring_soon',
          isAnomaly: true,
          region: 'all',
          emptyValue: '',
          nullableValue: null,
          missingValue: undefined,
        },
      });

      expect(query).toEqual({
        q: 'Rotterdam',
        sort: '-created_at',
        page: 2,
        per_page: 25,
        'filter[status]': 'in_transit',
        'filter[license_status]': 'expiring_soon',
        'filter[is_anomaly]': 'true',
      });
    });
  });
});
