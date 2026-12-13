/**
 * Payload-First Security TDD Test Suite for XH Fashion Firestore Rules.
 * Validates Dirty Dozen invariants against @firebase/rules-unit-testing when run with Firebase Emulator.
 */

export const DIRTY_DOZEN_PAYLOADS = [
  {
    name: 'Shadow field injection on order create',
    collection: 'orders',
    operation: 'create',
    payload: {
      orderNumber: 'XH-999999',
      phoneHash: 'a'.repeat(64),
      encryptedForAdmin: 'enc_admin_payload',
      encryptedForCustomer: 'enc_cust_payload',
      paymentMethod: 'COD',
      items: [{ productId: 'p1', name: 'Kurti', price: 1200, quantity: 1 }],
      subtotal: 1200,
      deliveryCharge: 80,
      total: 1280,
      status: 'Pending',
      isPaid: true,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: 'Forged initial order status',
    collection: 'orders',
    operation: 'create',
    payload: {
      orderNumber: 'XH-999998',
      phoneHash: 'b'.repeat(64),
      encryptedForAdmin: 'enc_admin_payload',
      encryptedForCustomer: 'enc_cust_payload',
      paymentMethod: 'COD',
      items: [{ productId: 'p1', name: 'Kurti', price: 1200, quantity: 1 }],
      subtotal: 1200,
      deliveryCharge: 80,
      total: 1280,
      status: 'Delivered',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: 'Invalid phoneHash format',
    collection: 'orders',
    operation: 'create',
    payload: {
      orderNumber: 'XH-999997',
      phoneHash: 'not-a-sha256-hash',
      encryptedForAdmin: 'enc_admin_payload',
      encryptedForCustomer: 'enc_cust_payload',
      paymentMethod: 'COD',
      items: [{ productId: 'p1', name: 'Kurti', price: 1200, quantity: 1 }],
      subtotal: 1200,
      deliveryCharge: 80,
      total: 1280,
      status: 'Pending',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: 'Wrong verifier proof on adminProofs',
    collection: 'adminProofs',
    operation: 'create',
    payload: {
      verifier: 'f'.repeat(64),
    },
    expected: 'PERMISSION_DENIED',
  },
];
