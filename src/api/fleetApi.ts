import { vehiclesApi, type VehicleDetailPayload, type VehicleInput } from './vehicles';

export type { VehicleDetailPayload, VehicleInput };

export const fleetApi = {
  listVehicles: vehiclesApi.listAll,
  listDepots: vehiclesApi.listDepots,
  getVehicleDetail: vehiclesApi.getDetail,
  createVehicle: vehiclesApi.create,
  updateVehicle: vehiclesApi.update,
  deleteVehicle: vehiclesApi.remove,
  addVehicleDocument: vehiclesApi.addDocument,
};
