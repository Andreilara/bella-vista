import {getDb, getGroup, groupMoney} from './db.js';

export const REWARDS = {earnPerPesos: 100, points: 50, discount: 100};

export function rewardBalance(userId, db = getDb()) {
 return db.prepare('SELECT COALESCE(SUM(points),0) AS points FROM loyalty_history WHERE user_id=?').get(userId).points;
}

export function rewardAdjustment(db, userId, bookingId, points, kind) {
 if (points) db.prepare('INSERT INTO loyalty_history(user_id,booking_id,points,kind,at) VALUES (?,?,?,?,?)')
  .run(userId, bookingId, points, kind, Date.now());
}

// Call inside the transaction that changes the booking or its ledger.
export function settleRewards(db, bookingId) {
 const rows = getGroup(bookingId);
 const booking = rows[0];
 if (!booking?.userId) return;
 const money = groupMoney(bookingId);
 const total = rows.reduce((amount, row) => amount + row.total, 0);
 const earned = db.prepare("SELECT COALESCE(SUM(points),0) AS points FROM loyalty_history WHERE booking_id=? AND kind IN ('earned','earnings adjusted')")
  .get(bookingId).points;
 // Once a completed stay qualified, a later refund reduces earnings to what remains paid.
 const eligible = booking.status === 'completed' && (earned > 0 || money.paid >= total + money.charges)
  ? Math.max(0, Math.min(total, money.paid - money.charges)) : 0;
 const adjustment = Math.floor(eligible / REWARDS.earnPerPesos) - earned;
 rewardAdjustment(db, booking.userId, bookingId, adjustment, adjustment > 0 ? 'earned' : 'earnings adjusted');
 if (booking.status !== 'cancelled' || money.paid > 0) return;
 const spent = db.prepare("SELECT COALESCE(SUM(points),0) AS points FROM loyalty_history WHERE booking_id=? AND kind IN ('reserved','redeemed','released','restored','reservation settled')")
  .get(bookingId).points;
 const checkout = db.prepare('SELECT state FROM hosted_checkouts WHERE booking_id=?').get(bookingId);
 if (checkout && ['creating','open'].includes(checkout.state)) return;
 rewardAdjustment(db, booking.userId, bookingId, -spent, checkout?.state === 'paid' ? 'restored' : 'released');
}

