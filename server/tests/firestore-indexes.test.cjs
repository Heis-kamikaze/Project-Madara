const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const config = JSON.parse(fs.readFileSync(path.join(root, 'firebase.json'), 'utf8'));
const manifest = JSON.parse(fs.readFileSync(path.join(root, config.firestore.indexes), 'utf8'));
const expected = [
  ['orders', 'status', 'reservationExpiresAt'], ['orders', 'userId', 'status'],
  ['products', 'status', 'deletedAt:desc'], ['collections', 'status', 'deletedAt:desc'],
  ['collections', 'status', 'availableUntil'], ['products', 'status', 'createdAt:desc'],
  ['products', 'collectionId', 'status', 'createdAt:desc'], ['collections', 'status', 'createdAt:desc'],
  ['orders', 'userId', 'createdAt:desc'], ['orders', 'status', 'createdAt:desc'],
  ['orders', 'paymentStatus', 'totalNgn'],
  ['consultations', 'userId', 'createdAt:desc'], ['consultations', 'status', 'createdAt:desc'],
  ['consultations', 'userId', 'status'],
  ['posts', 'status', 'publishedAt:desc'], ['posts', 'status', 'type', 'publishedAt:desc'],
  ['supportConversations', 'userId', 'lastMessageAt:desc'], ['supportConversations', 'status', 'lastMessageAt:desc'],
  ['authenticityCodes', 'status', 'createdAt:desc'], ['users', 'role', 'createdAt:desc'], ['inbox', 'read', 'createdAt:desc'],
];
for (const [group, ...fields] of expected) {
  assert(manifest.indexes.some(i => i.collectionGroup === group && i.queryScope === 'COLLECTION' && i.fields.length === fields.length && fields.every((f, j) => {
    const [name, order] = f.split(':');
    return i.fields[j].fieldPath === name && i.fields[j].order === (order === 'desc' ? 'DESCENDING' : 'ASCENDING');
  })), `Missing ${group}: ${fields.join(', ')}`);
}
assert.equal(new Set(manifest.indexes.map(i => JSON.stringify(i))).size, manifest.indexes.length);
console.log(`Index manifest check passed: ${expected.length} required composite definitions. Existing four-field index retained pending live review.`);
