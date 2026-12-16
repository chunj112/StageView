
import { readFileSync } from 'node:fs';
import { Object3D, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { matchesPhysicalLayout } from '../../booking/useLiveInventory';
import { seatIdAt } from '../seating/SeatPicker';
import { LayoutMismatch, validateApprovedLayout, type ApprovedLayout } from './approvedLayout';

const url = new URL('../../../../public/models/stageview-3d06/layout.stageview-arena-v1.json', import.meta.url);
const readLayout = (): ApprovedLayout => JSON.parse(readFileSync(url, 'utf-8'));

describe('approved booking layout', () => {
  it('uses the same physical contract as live booking and keeps all instance coordinates', () => {
    const layout = readLayout();
    expect(validateApprovedLayout(layout).seats).toHaveLength(1200);
    expect(matchesPhysicalLayout(layout)).toBe(true);
    expect(layout.blocks).toHaveLength(17);
  });

  it('rejects a mismatched version, swapped identity, and a shifted eye position', () => {
    const layout = readLayout();
    expect(() => validateApprovedLayout({ ...layout, layoutVersion: 'different' })).toThrow(LayoutMismatch);
    const second = readLayout();
    second.seats[600].instanceId = 1;
    expect(() => validateApprovedLayout(second)).toThrow(LayoutMismatch);
    const third = readLayout();
    third.seats[0].eyePosition[1] += .1;
    expect(() => validateApprovedLayout(third)).toThrow(LayoutMismatch);
  });

  it('resolves instance zero on two separate render batches and retains the legacy mapping', () => {
    const object = new Object3D();
    const hit = { instanceId: 0, distance: 1, point: new Vector3(), object };
    object.userData.seatIds = ['vip-floor-A-1-1'];
    expect(seatIdAt(hit)).toBe('vip-floor-A-1-1');
    object.userData.seatIds = ['left-grandstand-A-1-1'];
    expect(seatIdAt(hit)).toBe('left-grandstand-A-1-1');
    expect(seatIdAt({ ...hit, instanceId: 1 })).toBeUndefined();
    object.userData = {};
    object.name = 'Seat upholstery';
    expect(seatIdAt(hit)).toBe('vip-floor-A-1-1');
  });
});
