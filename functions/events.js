const { createHash, randomBytes } = require('node:crypto');
const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');

const region = 'northamerica-northeast1';
const eventIdPattern = /^[a-zA-Z0-9_-]{1,70}$/;
const ticketPattern = /^CCE1:[A-Za-z0-9_-]{24}$/;
const ticketHash = ticket => createHash('sha256').update(ticket).digest('hex');

function validWindow(event, now) {
  return event.exists && event.get('enabled') === true &&
    Number.isSafeInteger(event.get('opensAt')) && Number.isSafeInteger(event.get('closesAt')) &&
    event.get('opensAt') <= now && now < event.get('closesAt');
}

exports.issueEventTicket = onCall({ region }, async request => {
  const uid = request.auth?.uid;
  const eventId = request.data?.eventId;
  if (!uid) throw new HttpsError('unauthenticated', 'Sign in to get your ticket.');
  if (typeof eventId !== 'string' || !eventIdPattern.test(eventId)) {
    throw new HttpsError('invalid-argument', 'Select a valid event.');
  }

  const db = getFirestore();
  const event = db.collection('campaignEvents').doc(eventId);
  const rsvp = db.collection('rsvps').doc(eventId + '__' + uid);
  const attendee = event.collection('attendance').doc(uid);
  return db.runTransaction(async transaction => {
    const [schedule, reservation, attendance] = await transaction.getAll(event, rsvp, attendee);
    const now = Date.now();
    if (attendance.get('checkedInAt')) return { checkedIn: true, points: attendance.get('points') };
    if (!validWindow(schedule, now)) throw new HttpsError('failed-precondition', 'The event check-in window is closed.');
    if (reservation.get('uid') !== uid || reservation.get('eid') !== eventId) {
      throw new HttpsError('failed-precondition', 'RSVP before checking in.');
    }
    if (attendance.get('expiresAt') > now) return { ticket: attendance.get('ticket') };

    const ticket = 'CCE1:' + randomBytes(18).toString('base64url');
    const expiresAt = Math.min(now + 10 * 60_000, schedule.get('closesAt'));
    const record = db.collection('eventTickets').doc(ticketHash(ticket));
    transaction.set(attendee, { ticket, expiresAt });
    transaction.create(record, { eventId, uid, expiresAt: new Date(expiresAt) });
    return { ticket };
  });
});

exports.redeemEventTicket = onCall({ region }, async request => {
  if (request.auth?.token?.staff !== true) throw new HttpsError('permission-denied', 'A staff account is required.');
  const ticket = request.data?.ticket;
  if (typeof ticket !== 'string' || !ticketPattern.test(ticket)) {
    throw new HttpsError('invalid-argument', 'Enter a valid event ticket.');
  }

  const db = getFirestore();
  const record = db.collection('eventTickets').doc(ticketHash(ticket));
  return db.runTransaction(async transaction => {
    const issued = await transaction.get(record);
    if (!issued.exists) throw new HttpsError('not-found', 'Ticket not found.');
    const uid = issued.get('uid');
    const eventId = issued.get('eventId');
    const event = db.collection('campaignEvents').doc(eventId);
    const attendee = event.collection('attendance').doc(uid);
    const rsvp = db.collection('rsvps').doc(eventId + '__' + uid);
    const [schedule, attendance, reservation] = await transaction.getAll(event, attendee, rsvp);
    if (attendance.get('checkedInAt')) return { alreadyCheckedIn: true, points: attendance.get('points') };
    if (!validWindow(schedule, Date.now()) || issued.get('expiresAt').toMillis() <= Date.now() ||
        attendance.get('ticket') !== ticket || reservation.get('uid') !== uid) {
      throw new HttpsError('failed-precondition', 'This ticket has expired or is no longer valid.');
    }

    const points = schedule.get('points');
    if (!Number.isSafeInteger(points) || points < 0 || points > 100) {
      throw new HttpsError('failed-precondition', 'This event has an invalid reward configuration.');
    }
    transaction.update(attendee, { checkedInAt: FieldValue.serverTimestamp(), points });
    transaction.update(record, { redeemedAt: FieldValue.serverTimestamp() });
    transaction.set(db.collection('openingAccounts').doc(uid), {
      eventPoints: FieldValue.increment(points)
    }, { merge: true });
    return { alreadyCheckedIn: false, points };
  });
});
