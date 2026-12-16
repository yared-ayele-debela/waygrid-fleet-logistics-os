import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { FreightUnit, TruckBay } from '@/types';
import { TruckBayView } from './TruckBayView';

const sampleUnits: Record<string, FreightUnit> = {
  u1: {
    id: 'u1',
    code: 'FU-101',
    name: 'Automotive Parts',
    category: 'Pallet',
    weightKg: 1400,
    volumeM3: 3.6,
    dimensionsCm: '120x80x140',
    fragile: false,
    temperatureControlled: false,
    priority: 'express',
    color: '#7C3AED',
  },
  u2: {
    id: 'u2',
    code: 'FU-102',
    name: 'Heavy Machinery',
    category: 'Crate',
    weightKg: 2600,
    volumeM3: 4.5,
    dimensionsCm: '120x100x160',
    fragile: false,
    temperatureControlled: false,
    priority: 'critical',
    color: '#0EA5E9',
  },
};

describe('TruckBayView', () => {
  it('renders dynamic 3-row x 5-column bay grids without collapsing rows', () => {
    const letters = ['A', 'B', 'C'];
    const bays: TruckBay[] = [];
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 5; c++) {
        bays.push({
          id: `bay-${r}-${c}`,
          label: `${letters[r]}${c + 1}`,
          row: r,
          col: c,
          maxWeightKg: 2200,
          maxVolumeM3: 7,
          unitIds: r === 0 && c === 0 ? ['u1'] : r === 2 && c === 4 ? ['u2'] : [],
        });
      }
    }

    render(
      <TruckBayView
        vehiclePlate="NL-101-HL"
        layoutName="Heavy Semi-Trailer 15-Bay (A1–C5)"
        layoutRows={3}
        layoutCols={5}
        bays={bays}
        unitsById={sampleUnits}
      />,
    );

    expect(screen.getByText('NL-101-HL')).toBeInTheDocument();
    expect(screen.getByText('3×5 Cargo Bay Grid (15 Bays)')).toBeInTheDocument();
    expect(screen.getByText('A1')).toBeInTheDocument();
    expect(screen.getByText('B3')).toBeInTheDocument();
    expect(screen.getByText('C5')).toBeInTheDocument();

    // C5 has 2600 kg > 2200 kg max -> renders overload warning indicator
    expect(screen.getByLabelText('Bay overloaded')).toBeInTheDocument();
  });

  it('invokes onRemoveUnitFromBay on double-clicking a loaded freight chip', async () => {
    const user = userEvent.setup();
    const onRemove = vi.fn();
    const bays: TruckBay[] = [
      {
        id: 'bay-u1',
        label: 'U1',
        row: 0,
        col: 0,
        maxWeightKg: 2400,
        maxVolumeM3: 7,
        unitIds: ['u1'],
      },
      {
        id: 'bay-l1',
        label: 'L1',
        row: 1,
        col: 0,
        maxWeightKg: 2400,
        maxVolumeM3: 7,
        unitIds: [],
      },
    ];

    render(
      <TruckBayView
        vehiclePlate="DE-202-HL"
        layoutRows={2}
        layoutCols={1}
        bays={bays}
        unitsById={sampleUnits}
        onRemoveUnitFromBay={onRemove}
      />,
    );

    await user.dblClick(screen.getByText('FU-101'));
    expect(onRemove).toHaveBeenCalledWith('u1', 'bay-u1');
  });
});
