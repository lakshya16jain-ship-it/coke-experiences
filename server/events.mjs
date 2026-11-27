// Staffed event check-in: attendees get a short-lived QR ticket, staff redeem it.
import { createHash, randomBytes } from 'node:crypto';
import { FieldValue } from 'firebase-admin/firestore';
import { HttpError, db, requireUid } from './core.mjs';
import { creditPool } from './houses.mjs';

const eventIdPattern = /^[a-zA-Z0-9_-]{1,70}$/;
const ticketPattern = /^CCE1:[A-Za-z0-9_-]{24}$/;
const ticketHash = ticket => createHash('sha256').update(ticket).digest('hex');

function validWindow(event, now) {
  return event.exists && event.get('enabled') === true &&
    Number.isSafeInteger(event.get('opensAt')) && Number.isSafeInteger(event.get('closesAt')) &&
    event.get('opensAt') <= now && now < event.get('closesAt');
}

export async function issueEventTicket({ auth, data }) {
  const uid = requireUid(auth, 'Sign in to get your ticket.');
  const eventId = data?.eventId;
  if (typeof eventId !== 'string' || !eventIdPattern.test(eventId)) throw new HttpError('invalid-argument', 'Select a valid event.');

  const store = db();
  const event = store.collection('campaignEvents').doc(eventId);
  const rsvp = store.collection('rsvps').doc(eventId + '__' + uid);
  const attendee = event.collection('attendance').doc(uid);
  return store.runTransaction(async transaction => {
    const [schedule, reservation, attendance] = await transaction.getAll(event, rsvp, attendee);
    const now = Date.now();
    if (attendance.get('checkedInAt')) return { checkedIn: true, points: attendance.get('points') };
    if (!validWindow(schedule, now)) throw new HttpError('failed-precondition', 'The event check-in window is closed.');
    if (reservation.get('uid') !== uid || reservation.get('eid') !== eventId) throw new HttpError('failed-precondition', 'RSVP before checking in.');
    if (attendance.get('expiresAt') > now) return { ticket: attendance.get('ticket') };

    const ticket = 'CCE1:' + randomBytes(18).toString('base64url');
    const expiresAt = Math.min(now + 10 * 60_000, schedule.get('closesAt'));
    transaction.set(attendee, { ticket, expiresAt });
    transaction.create(store.collection('eventTickets').doc(ticketHash(ticket)), { eventId, uid, expiresAt: new Date(expiresAt) });
    return { ticket };
  });
}

export async function redeemEventTicket({ auth, data }) {
  if (auth?.staff !== true) throw new HttpError('permission-denied', 'A staff account is required.');
  const ticket = data?.ticket;
  if (typeof ticket !== 'string' || !ticketPattern.test(ticket)) throw new HttpError('invalid-argument', 'Enter a valid event ticket.');

  const store = db();
  const record = store.collection('eventTickets').doc(ticketHash(ticket));
  return store.runTransaction(async transaction => {
    const issued = await transaction.get(record);
    if (!issued.exists) throw new HttpError('not-found', 'Ticket not found.');
    const uid = issued.get('uid');
    const eventId = issued.get('eventId');
    const event = store.collection('campaignEvents').doc(eventId);
    const attendee = event.collection('attendance').doc(uid);
    const rsvp = store.collection('rsvps').doc(eventId + '__' + uid);
    const [schedule, attendance, reservation] = await transaction.getAll(event, attendee, rsvp);
    const membership = await transaction.get(store.collection('houseMembers').where('uid', '==', uid).limit(1));
    const house = membership.docs[0]?.get('code') ?? null;
    if (attendance.get('checkedInAt')) return { alreadyCheckedIn: true, points: attendance.get('points') };
    if (!validWindow(schedule, Date.now()) || issued.get('expiresAt').toMillis() <= Date.now() ||
        attendance.get('ticket') !== ticket || reservation.get('uid') !== uid) {
      throw new HttpError('failed-precondition', 'This ticket has expired or is no longer valid.');
    }
    const points = schedule.get('points');
    if (!Number.isSafeInteger(points) || points < 0 || points > 100) {
      throw new HttpError('failed-precondition', 'This event has an invalid reward configuration.');
    }
    transaction.update(attendee, { checkedInAt: FieldValue.serverTimestamp(), points });
    transaction.update(record, { redeemedAt: FieldValue.serverTimestamp() });
    transaction.set(store.collection('openingAccounts').doc(uid), { eventPoints: FieldValue.increment(points) }, { merge: true });
    creditPool(transaction, store, house, uid, points);
    return { alreadyCheckedIn: false, points };
  });
}
