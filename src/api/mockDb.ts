import {
  MOCK_ACTIVITIES,
  MOCK_ALERTS,
  MOCK_COMPANY_SETTINGS,
  MOCK_DEPOTS,
  MOCK_DRIVERS,
  MOCK_FUEL_ENTRIES,
  MOCK_GEOFENCES,
  MOCK_MAINTENANCE_ORDERS,
  MOCK_NOTIFICATION_RULES,
  MOCK_SERVICE_REMINDERS,
  MOCK_SHIPMENTS,
  MOCK_VEHICLES,
} from '@/mocks';

/**
 * In-memory mutable mock database used exclusively by /src/api/* services.
 * Replacing /src/api/* methods with real REST fetch calls removes this layer
 * with zero changes required in React components or hooks.
 */
export const mockDb = {
  depots: structuredClone(MOCK_DEPOTS),
  vehicles: structuredClone(MOCK_VEHICLES),
  drivers: structuredClone(MOCK_DRIVERS),
  shipments: structuredClone(MOCK_SHIPMENTS),
  maintenanceOrders: structuredClone(MOCK_MAINTENANCE_ORDERS),
  serviceReminders: structuredClone(MOCK_SERVICE_REMINDERS),
  fuelEntries: structuredClone(MOCK_FUEL_ENTRIES),
  alerts: structuredClone(MOCK_ALERTS),
  activities: structuredClone(MOCK_ACTIVITIES),
  geofences: structuredClone(MOCK_GEOFENCES),
  companySettings: structuredClone(MOCK_COMPANY_SETTINGS),
  notificationRules: structuredClone(MOCK_NOTIFICATION_RULES),
};
