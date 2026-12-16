/**
 * Convert INR value (number) to integer paise safely.
 */
export function inrToPaise(inr) {
  return Math.round(Number(inr) * 100);
}

/**
 * Convert integer paise to INR with 2-decimal precision.
 */
export function paiseToInr(paise) {
  return Number((Number(paise) / 100).toFixed(2));
}

/**
 * Deterministic equal delivery-fee split in integer paise (PRD FR-FEE-01, FR-FEE-02, Fig. 9).
 * Participants must already be sorted stably (joinedAt ASC, userId ASC).
 * Remainder paise are distributed +1p to the first `remainder` participants so sum === totalPaise.
 */
export function computeDeliverySharesPaise(totalPaise, participantCount) {
  if (!Number.isInteger(totalPaise) || totalPaise < 0) {
    throw new Error('totalPaise must be a non-negative integer.');
  }
  if (!Number.isInteger(participantCount) || participantCount <= 0) {
    return [];
  }
  const basePaise = Math.floor(totalPaise / participantCount);
  const remainder = totalPaise % participantCount;
  return Array.from({ length: participantCount }, (_, idx) => basePaise + (idx < remainder ? 1 : 0));
}
