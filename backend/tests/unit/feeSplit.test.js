import assert from 'node:assert/strict';
import test from 'node:test';
import { computeDeliverySharesPaise, inrToPaise, paiseToInr } from '../../src/utils/money.js';

test('computeDeliverySharesPaise splits evenly without remainder', () => {
  const shares = computeDeliverySharesPaise(4000, 4);
  assert.deepEqual(shares, [1000, 1000, 1000, 1000]);
  assert.equal(
    shares.reduce((a, b) => a + b, 0),
    4000
  );
});

test('computeDeliverySharesPaise distributes remainder deterministically so sum equals total', () => {
  // PRD / Architecture Fig. 9 worked example: 5000p / 3 => 1667, 1667, 1666
  const shares = computeDeliverySharesPaise(5000, 3);
  assert.deepEqual(shares, [1667, 1667, 1666]);
  assert.equal(
    shares.reduce((a, b) => a + b, 0),
    5000
  );

  // Uneven 4000p / 3 => 1334, 1333, 1333
  const shares40 = computeDeliverySharesPaise(4000, 3);
  assert.deepEqual(shares40, [1334, 1333, 1333]);
  assert.equal(
    shares40.reduce((a, b) => a + b, 0),
    4000
  );

  // Uneven 100p / 7 => 15, 15, 14, 14, 14, 14, 14
  const shares7 = computeDeliverySharesPaise(100, 7);
  assert.deepEqual(shares7, [15, 15, 14, 14, 14, 14, 14]);
  assert.equal(
    shares7.reduce((a, b) => a + b, 0),
    100
  );
});

test('computeDeliverySharesPaise handles single participant and zero total', () => {
  assert.deepEqual(computeDeliverySharesPaise(3000, 1), [3000]);
  assert.deepEqual(computeDeliverySharesPaise(0, 3), [0, 0, 0]);
  assert.deepEqual(computeDeliverySharesPaise(4000, 0), []);
});

test('inrToPaise and paiseToInr round cleanly', () => {
  assert.equal(inrToPaise(16.67), 1667);
  assert.equal(paiseToInr(1667), 16.67);
});
