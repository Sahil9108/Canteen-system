import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

const rules = fs.readFileSync('firestore.rules', 'utf8');

test('rules start with rules_version 2 and default-deny catch-all', () => {
  assert.match(rules, /rules_version\s*=\s*'2';/);
  assert.match(rules, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;\s*\}/);
});

test('all Dirty Dozen invariants are statically enforced in firestore.rules', () => {
  // 1. Unauthenticated order list denied (isStaff required)
  assert.match(rules, /allow list:\s*if isStaff\(\)/);
  // 2 & 3. Zero-login order create enforces PENDING + UNPAID
  assert.match(rules, /incoming\(\)\.status == 'PENDING'/);
  assert.match(rules, /incoming\(\)\.paymentStatus == 'UNPAID'/);
  // 4. Shadow field injection blocked via hasOnly
  assert.match(rules, /data\.keys\(\)\.hasOnly\(/);
  // 5. Positive total == subtotal enforced
  assert.match(rules, /data\.subtotal > 0 && data\.subtotal <= 100000/);
  assert.match(rules, /data\.total == data\.subtotal/);
  // 6. Server timestamp integrity enforced
  assert.match(rules, /incoming\(\)\.createdAt == request\.time/);
  assert.match(rules, /incoming\(\)\.updatedAt == request\.time/);
  // 7. ID poisoning guards
  assert.match(rules, /function isValidId\(id\)/);
  assert.match(rules, /function isValidTableId\(id\)/);
  assert.match(rules, /function isValidEmailKey\(id\)/);
  // 8. Table existence check for zero-login orders
  assert.match(rules, /incoming\(\)\.tableId == 'COUNTER'\s*\|\|\s*exists\(/);
  // 9. Admin-only RBAC collection writes
  assert.match(rules, /match \/admins\/\{userId\}[\s\S]*allow create: if isAdmin\(\)/);
  assert.match(rules, /match \/staffInvites\/\{emailId\}[\s\S]*allow create: if isAdmin\(\)/);
  // 10. Staff can only toggle isAvailable on menuItems
  assert.match(rules, /affectedKeys\(\)\.hasOnly\(\['isAvailable', 'updatedAt'\]\)/);
  // 11. Email verification strictly enforced before reading token.email
  assert.match(rules, /request\.auth\.token\.email_verified == true/);
  // 12. Terminal state locking prevents resurrecting CANCELLED orders
  assert.match(rules, /existing\(\)\.status != 'CANCELLED'/);
});
