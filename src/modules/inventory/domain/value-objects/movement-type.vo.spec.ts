import { InvalidMovementTypeError, MovementType, MOVEMENT_TYPES } from './movement-type.vo';

describe('MovementType', () => {
  it.each([...MOVEMENT_TYPES])('accepts %s', (type) => {
    expect(MovementType.create(type).value).toBe(type);
  });

  it('rejects unknown types', () => {
    expect(() => MovementType.create('SCRAP')).toThrow(InvalidMovementTypeError);
  });

  it('identifies adjustments', () => {
    expect(MovementType.create('ADJUSTMENT').isAdjustment()).toBe(true);
    expect(MovementType.create('RECEIPT').isAdjustment()).toBe(false);
  });
});
