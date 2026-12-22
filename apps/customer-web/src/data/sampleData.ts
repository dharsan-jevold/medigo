import type { Medicine, Pharmacy, Order, CustomerNotification, NavItem } from '../types';

export const CATEGORIES = [
  'All',
  'Fever & Pain Relief',
  'Cold & Cough',
  'Digestive Care',
  'First Aid',
  'Vitamins & Supplements',
  'Personal Care',
  'Cardiac Care',
  'Other Medicines',
];

export interface RouteInfo {
  nav: NavItem;
  path: string;
  param?: string;
  invalidPath?: string;
}

export const NAV_TO_PATH: Record<NavItem, string> = {
  dashboard: '/dashboard',
  pharmacies: '/pharmacy',
  'pharmacy-detail': '/pharmacy',
  medicines: '/dashboard',
  'upload-rx': '/pharmact/upload-prescription',
  'prescription-success': '/prescription-success',
  requests: '/orders',
  'request-detail': '/orders',
  orders: '/orders',
  addresses: '/addresses',
  payments: '/payments',
  notifications: '/notifications',
  support: '/help',
  profile: '/profile',
  'estimate-review': '/estimate-review',
  'request-review': '/cart',
  cart: '/cart',
  checkout: '/checkout',
  'order-tracking': '/order-tracking',
  login: '/login',
  register: '/register',
};

export const PATH_TO_NAV: Record<string, NavItem> = {
  '/': 'dashboard',
  '/home': 'dashboard',
  '/dashboard': 'dashboard',
  '/pharmacy': 'pharmacies',
  '/pharmacies': 'pharmacies',
  '/medicines': 'dashboard',
  '/medicine': 'dashboard',
  '/pharmact/upload-prescription': 'upload-rx',
  '/upload-prescription': 'upload-rx',
  '/prescription-success': 'prescription-success',
  '/requests': 'orders',
  '/orders': 'orders',
  '/cart': 'cart',
  '/checkout': 'checkout',
  '/estimate-review': 'estimate-review',
  '/order-tracking': 'order-tracking',
  '/addresses': 'addresses',
  '/payments': 'payments',
  '/notifications': 'notifications',
  '/help': 'support',
  '/profile': 'profile',
  '/login': 'login',
  '/register': 'register',
};

export function parseRoute(pathname: string): RouteInfo {
  let clean = (pathname || '/').replace(/\/$/, '') || '/';
  if (clean === '/customer' || clean.startsWith('/customer/')) {
    clean = clean.replace(/^\/customer/, '') || '/';
  }

  // Home / Dashboard
  if (clean === '/' || clean === '/home' || clean === '/dashboard' || clean === '/about' || clean === '/how-it-works') {
    return { nav: 'dashboard', path: '/dashboard' };
  }

  // Login & Register
  if (clean === '/login') {
    return { nav: 'login', path: '/login' };
  }
  if (clean === '/register') {
    return { nav: 'register', path: '/register' };
  }

  // Upload Prescription (specifically handling /pharmact/upload-prescription typo from requirements)
  if (
    clean === '/pharmact/upload-prescription' ||
    clean === '/pharmacy/upload-prescription' ||
    clean === '/pharmacies/upload-prescription' ||
    clean === '/upload-prescription' ||
    clean === '/upload-rx'
  ) {
    return { nav: 'upload-rx', path: '/pharmact/upload-prescription' };
  }

  // Prescription Submission Success: /prescription-success or /prescription-success/:requestId
  const rxSuccessMatch = clean.match(/^\/prescription-success(?:\/([^/]+))?$/);
  if (rxSuccessMatch) {
    return { nav: 'prescription-success', path: clean, param: rxSuccessMatch[1] ? decodeURIComponent(rxSuccessMatch[1]) : undefined };
  }

  // Pharmacy list
  if (clean === '/pharmacy' || clean === '/pharmacies') {
    return { nav: 'pharmacies', path: '/pharmacy' };
  }

  // Pharmacy Details: /pharmacy/:pharmacyId
  const pharmacyMatch = clean.match(/^\/pharmac(?:y|ies)\/([^/]+)$/);
  if (pharmacyMatch && pharmacyMatch[1] !== 'upload-prescription') {
    return { nav: 'pharmacy-detail', path: clean, param: decodeURIComponent(pharmacyMatch[1]) };
  }

  // Medicines (Removed - Redirect to Dashboard)
  if (clean === '/medicines' || clean === '/medicine') {
    return { nav: 'dashboard', path: '/dashboard' };
  }

  // Cart / Request Review
  if (clean === '/cart' || clean === '/request-review') {
    return { nav: 'cart', path: '/cart' };
  }

  // Checkout
  if (clean === '/checkout') {
    return { nav: 'checkout', path: '/checkout' };
  }

  // Estimate Review
  const quoteMatch = clean.match(/^\/orders?\/([^/]+)\/quote$/);
  if (quoteMatch) {
    return { nav: 'estimate-review', path: clean, param: decodeURIComponent(quoteMatch[1]) };
  }
  if (clean === '/estimate-review' || clean === '/estimate') {
    return { nav: 'estimate-review', path: '/estimate-review' };
  }

  // Legacy request URLs redirect to the unified Orders page.
  if (clean === '/requests' || clean === '/request') {
    return { nav: 'orders', path: '/orders' };
  }

  // Legacy request details: /requests/:requestId
  const reqMatch = clean.match(/^\/requests?\/([^/]+)$/);
  if (reqMatch) {
    return { nav: 'request-detail', path: `/orders/${reqMatch[1]}`, param: decodeURIComponent(reqMatch[1]) };
  }

  // Orders List
  if (clean === '/orders' || clean === '/order') {
    return { nav: 'orders', path: '/orders' };
  }

  // Tracking has its own URL so an order URL always opens its details.
  const trackingMatch = clean.match(/^\/orders?\/([^/]+)\/tracking$/);
  if (trackingMatch) {
    return { nav: 'order-tracking', path: clean, param: decodeURIComponent(trackingMatch[1]) };
  }

  // Order Details: /orders/:orderId
  const ordMatch = clean.match(/^\/orders?\/([^/]+)$/);
  if (ordMatch) {
    return { nav: 'request-detail', path: clean, param: decodeURIComponent(ordMatch[1]) };
  }

  // Direct Order Tracking
  if (clean === '/order-tracking' || clean === '/tracking') {
    return { nav: 'order-tracking', path: '/order-tracking' };
  }

  // Profile
  if (clean === '/profile') {
    return { nav: 'profile', path: '/profile' };
  }

  // Addresses
  if (clean === '/addresses' || clean === '/address') {
    return { nav: 'addresses', path: '/addresses' };
  }

  // Payments and an individual receipt
  const paymentMatch = clean.match(/^\/payments?\/([^/]+)$/);
  if (paymentMatch) {
    return { nav: 'payments', path: clean, param: decodeURIComponent(paymentMatch[1]) };
  }

  // Payments
  if (clean === '/payments' || clean === '/payment') {
    return { nav: 'payments', path: '/payments' };
  }

  // Notifications
  if (clean === '/notifications' || clean === '/notification') {
    return { nav: 'notifications', path: '/notifications' };
  }

  // Help & Support
  if (clean === '/help' || clean === '/support') {
    return { nav: 'support', path: '/help' };
  }

  return { nav: 'dashboard', path: clean, invalidPath: clean };
}

export function getNavFromPath(pathname: string): NavItem {
  return parseRoute(pathname).nav;
}

export function getPathForNav(nav: NavItem, param?: string): string {
  const isCustomerBase =
    typeof window !== 'undefined' &&
    (window.location.pathname === '/customer' || window.location.pathname.startsWith('/customer/'));
  const prefix = isCustomerBase ? '/customer' : '';

  if (nav === 'pharmacy-detail') {
    return `${prefix}/pharmacy/${param || 'seed-apollo'}`;
  }
  if (nav === 'request-detail') {
    return param ? `${prefix}/orders/${encodeURIComponent(param)}` : `${prefix}/orders`;
  }
  if (nav === 'estimate-review' && param) {
    return `${prefix}/orders/${encodeURIComponent(param)}/quote`;
  }
  if (nav === 'prescription-success') {
    return param ? `${prefix}/prescription-success/${param}` : `${prefix}/prescription-success`;
  }
  if (nav === 'order-tracking' && param) {
    return `${prefix}/orders/${encodeURIComponent(param)}/tracking`;
  }
  if (nav === 'payments' && param) {
    return `${prefix}/payments/${encodeURIComponent(param)}`;
  }

  const map: Record<NavItem, string> = {
    dashboard: '/dashboard',
    pharmacies: '/pharmacy',
    'pharmacy-detail': '/pharmacy',
    medicines: '/dashboard',
    'upload-rx': '/pharmact/upload-prescription',
    'prescription-success': '/prescription-success',
    requests: '/orders',
    'request-detail': '/orders',
    orders: '/orders',
    addresses: '/addresses',
    payments: '/payments',
    notifications: '/notifications',
    support: '/help',
    profile: '/profile',
    'estimate-review': '/estimate-review',
    'request-review': '/cart',
    cart: '/cart',
    checkout: '/checkout',
    'order-tracking': '/order-tracking',
    login: '/login',
    register: '/register',
  };

  return `${prefix}${map[nav] || '/dashboard'}`;
}

export const SAMPLE_MEDICINES: Medicine[] = [
  // 1. Fever & Pain Relief
  {
    id: 'cmvihh52m00017ktgm6vfqca4',
    name: 'Dolo 650',
    strength: '650 mg',
    dosageForm: 'Tablet',
    category: 'Fever & Pain Relief',
    genericName: 'Paracetamol',
    packSize: 'Strip of 15',
    requiresPrescription: false,
    price: 30.5,
  },
  {
    id: 'cmvh46vle00007ka4ot6lfazg',
    name: 'Paracetamol',
    strength: '500 mg',
    dosageForm: 'Tablet',
    category: 'Fever & Pain Relief',
    genericName: 'Acetaminophen',
    packSize: 'Strip of 10',
    requiresPrescription: false,
    price: 20,
  },
  {
    id: 'cmvh46vp600097ka45snhbqv1',
    name: 'Ibuprofen',
    strength: '200 mg',
    dosageForm: 'Tablet',
    category: 'Fever & Pain Relief',
    genericName: 'Ibuprofen',
    packSize: 'Strip of 10',
    requiresPrescription: false,
    price: 32.5,
  },

  // 2. Cold & Cough
  {
    id: 'cmvh46vnb00017ka4bhlzqlwo',
    name: 'Cetirizine',
    strength: '10 mg',
    dosageForm: 'Tablet',
    category: 'Cold & Cough',
    genericName: 'Cetirizine HCl',
    packSize: 'Strip of 10',
    requiresPrescription: false,
    price: 28,
  },
  {
    id: 'cmvihh54s000d7ktgvfbf75np',
    name: 'Benadryl Cough Syrup',
    strength: '100 ml',
    dosageForm: 'Syrup',
    category: 'Cold & Cough',
    genericName: 'Diphenhydramine',
    packSize: 'Bottle of 100 ml',
    requiresPrescription: false,
    price: 115,
  },
  {
    id: 'cmvh46vow00087ka4tuofnc9n',
    name: 'Saline nasal spray',
    strength: '0.65%',
    dosageForm: 'Nasal spray',
    category: 'Cold & Cough',
    genericName: 'Sodium Chloride',
    packSize: 'Bottle of 30 ml',
    requiresPrescription: false,
    price: 75,
  },

  // 3. Digestive Care
  {
    id: 'cmvihh52t00047ktglf444pb2',
    name: 'Pantoprazole',
    strength: '40 mg',
    dosageForm: 'Tablet',
    category: 'Digestive Care',
    genericName: 'Pantoprazole Sodium',
    packSize: 'Strip of 10',
    requiresPrescription: false,
    price: 85,
  },
  {
    id: 'cmvh46vo300057ka4l54ti863',
    name: 'Omeprazole',
    strength: '20 mg',
    dosageForm: 'Capsule',
    category: 'Digestive Care',
    genericName: 'Omeprazole',
    packSize: 'Strip of 15',
    requiresPrescription: false,
    price: 65,
  },
  {
    id: 'cmvihh54u000e7ktgxnr7p6tj',
    name: 'Digene Gel',
    strength: '200 ml',
    dosageForm: 'Antacid',
    category: 'Digestive Care',
    genericName: 'Magnesium Hydroxide + Simethicone',
    packSize: 'Bottle of 200 ml',
    requiresPrescription: false,
    price: 140,
  },
  {
    id: 'cmvh46vog00067ka43jmwd2y4',
    name: 'ORS',
    strength: '21 g',
    dosageForm: 'Powder sachet',
    category: 'Digestive Care',
    genericName: 'Oral Rehydration Salts',
    packSize: 'Box of 5 Sachets',
    requiresPrescription: false,
    price: 45,
  },

  // 4. First Aid
  {
    id: 'cmvjf7sue00067kis8tb4fjem',
    name: 'Antiseptic Solution',
    strength: '100 ml',
    dosageForm: 'Liquid',
    category: 'First Aid',
    genericName: 'Chlorhexidine & Cetrimide',
    packSize: 'Bottle of 100 ml',
    requiresPrescription: false,
    price: 60,
  },
  {
    id: 'cmvjf7sui00077kis11pn9uuc',
    name: 'Adhesive Bandages',
    strength: 'Standard',
    dosageForm: 'Strips',
    category: 'First Aid',
    genericName: 'Elastic Adhesive',
    packSize: 'Pack of 20',
    requiresPrescription: false,
    price: 50,
  },

  // 5. Vitamins & Supplements
  {
    id: 'cmvh46von00077ka47fjfid3x',
    name: 'Vitamin C',
    strength: '500 mg',
    dosageForm: 'Tablet',
    category: 'Vitamins & Supplements',
    genericName: 'Ascorbic Acid',
    packSize: 'Bottle of 60',
    requiresPrescription: false,
    price: 120,
  },
  {
    id: 'cmvjf7sum00097kisha9c5ho8',
    name: 'Vitamin D3',
    strength: '60000 IU',
    dosageForm: 'Capsule',
    category: 'Vitamins & Supplements',
    genericName: 'Cholecalciferol',
    packSize: 'Pack of 4',
    requiresPrescription: false,
    price: 95,
  },

  // 6. Personal Care
  {
    id: 'cmvjf7suo000a7kisoglg80ek',
    name: 'Hand Sanitizer',
    strength: '70% Alcohol',
    dosageForm: 'Gel',
    category: 'Personal Care',
    genericName: 'Ethyl Alcohol',
    packSize: 'Bottle of 200 ml',
    requiresPrescription: false,
    price: 85,
  },

  // 7. Prescription Medications
  {
    id: 'cmvh46vni00027ka4xoyl7n0t',
    name: 'Amoxicillin',
    strength: '500 mg',
    dosageForm: 'Capsule',
    category: 'Other Medicines',
    genericName: 'Amoxicillin Trihydrate',
    packSize: 'Strip of 10',
    requiresPrescription: true,
    price: 85,
  },
  {
    id: 'cmvh46vnp00037ka4jh4mkoc5',
    name: 'Azithromycin',
    strength: '500 mg',
    dosageForm: 'Tablet',
    category: 'Other Medicines',
    genericName: 'Azithromycin',
    packSize: 'Strip of 3',
    requiresPrescription: true,
    price: 110,
  },
  {
    id: 'cmvh46vnv00047ka460p45eek',
    name: 'Metformin',
    strength: '500 mg',
    dosageForm: 'Tablet',
    category: 'Other Medicines',
    genericName: 'Metformin Hydrochloride',
    packSize: 'Strip of 10',
    requiresPrescription: true,
    price: 35,
  },
];

export const SAMPLE_PHARMACIES: Pharmacy[] = [
  {
    id: 'seed-apollo',
    name: 'Apollo Pharmacy',
    area: 'Adyar',
    licenseRef: 'DL-TN/2024/091',
    operatingHours: '8:00 AM – 11:00 PM',
    distance: '1.2 km away',
    phone: '+91 44 2441 0022',
    isOpen: true,
    coverage: 'Express 30-min Delivery to Adyar & Besant Nagar',
  },
  {
    id: 'seed-wellness',
    name: 'Wellness Forever',
    area: 'Besant Nagar',
    licenseRef: 'DL-TN/2024/114',
    operatingHours: '24 Hours Open',
    distance: '2.8 km away',
    phone: '+91 44 2491 5533',
    isOpen: true,
    coverage: 'Standard 45-min Delivery across South Chennai',
  },
  {
    id: 'seed-medplus',
    name: 'MedPlus Health Store',
    area: 'Mylapore',
    licenseRef: 'DL-TN/2024/205',
    operatingHours: '8:00 AM – 10:30 PM',
    distance: '4.5 km away',
    phone: '+91 44 2464 8899',
    isOpen: true,
    coverage: 'Standard 50-min Delivery to Mylapore & RA Puram',
  },
];

export const SAMPLE_ORDERS: Order[] = [
  {
    id: 'sample-req-est',
    publicId: 'REQ-2026-088',
    status: 'ESTIMATED',
    createdAt: new Date(Date.now() - 3600000).toISOString(),
    customerNotes: 'Please verify antibiotic dosage with doctor slip.',
    isSample: true,
    pharmacyAssignments: [{ pharmacy: SAMPLE_PHARMACIES[0] }],
    address: {
      id: 'addr-default',
      label: 'Home',
      receiverName: 'Priya Raman',
      receiverPhone: '9876543210',
      line1: '12, Gandhi Street',
      area: 'Adyar',
      city: 'Chennai',
      postalCode: '600020',
      isDefault: true,
    },
    items: [
      { id: 'item-1', description: 'Paracetamol 500 mg', quantity: 1, availability: 'AVAILABLE' },
      { id: 'item-2', description: 'Augmentin 625 Duo', quantity: 1, availability: 'UNAVAILABLE' },
    ],
    files: [
      {
        id: 'file-1',
        originalName: 'Dr_Ramesh_Prescription_Oct22.pdf',
        mimeType: 'application/pdf',
        size: 245000,
        createdAt: new Date(Date.now() - 7200000).toISOString(),
      },
    ],
    estimates: [
      {
        id: 'est-1',
        version: 1,
        status: 'ADMIN_APPROVED',
        total: '205.00',
        createdAt: new Date(Date.now() - 1800000).toISOString(),
        note: 'Augmentin 625 is currently out of stock. We have proposed Clavam 625 (same Amoxicillin + Clavulanic Acid 500mg/125mg formulation) from Alkem.',
        deliveryFee: '25.00',
        taxAmount: '10.50',
        items: [
          {
            id: 'est-item-1',
            description: 'Paracetamol 500 mg (Dolo / Calpol)',
            quantity: 1,
            unitPrice: '20.00',
            lineTotal: '20.00',
            supplyStatus: 'Available to Supply',
          },
          {
            id: 'est-item-2',
            description: 'Augmentin 625 Duo',
            quantity: 1,
            unitPrice: '0.00',
            lineTotal: '0.00',
            supplyStatus: 'Unavailable',
          },
          {
            id: 'est-item-3',
            description: 'Clavam 625 Tablet (Alkem Laboratories)',
            quantity: 1,
            unitPrice: '149.50',
            lineTotal: '149.50',
            supplyStatus: 'Alternative Proposed',
            isAlternative: true,
            replacesDescription: 'Augmentin 625 Duo',
            genericDetail: 'Amoxicillin 500mg + Potassium Clavulanate 125mg IP',
          },
        ],
      },
    ],
    statusHistory: [
      { toStatus: 'NEW', createdAt: new Date(Date.now() - 7200000).toISOString(), note: 'Prescription uploaded by customer' },
      { toStatus: 'ASSIGNED', createdAt: new Date(Date.now() - 5400000).toISOString(), note: 'Fulfillment assigned to Apollo Pharmacy (Adyar)' },
      { toStatus: 'REVIEWING', createdAt: new Date(Date.now() - 3600000).toISOString(), note: 'Pharmacist reviewing medication line items' },
      { toStatus: 'ESTIMATED', createdAt: new Date(Date.now() - 1800000).toISOString(), note: 'Price estimate prepared with 1 alternative proposal' },
    ],
  },
  {
    id: 'sample-req-clarify',
    publicId: 'REQ-2026-079',
    status: 'NEEDS_DETAILS',
    createdAt: new Date(Date.now() - 86400000).toISOString(),
    isSample: true,
    clarificationRequired: true,
    clarificationReason: 'Doctor stamp missing or page blurry. Please re-upload a clear prescription slip.',
    pharmacyAssignments: [{ pharmacy: SAMPLE_PHARMACIES[1] }],
    items: [{ id: 'item-cl-1', description: 'Metformin 500 mg Extended Release', quantity: 2, availability: 'AVAILABLE' }],
    estimates: [],
    statusHistory: [
      { toStatus: 'NEW', createdAt: new Date(Date.now() - 86400000).toISOString(), note: 'Prescription uploaded' },
      { toStatus: 'NEEDS_DETAILS', createdAt: new Date(Date.now() - 80000000).toISOString(), note: 'Pharmacist requested clearer prescription image' },
    ],
  },
  {
    id: 'sample-ord-transit',
    publicId: 'ORD-2026-048',
    status: 'IN_DELIVERY',
    createdAt: new Date(Date.now() - 10800000).toISOString(),
    customerNotes: 'Please ring the bell and leave at door step.',
    paymentMethod: 'ONLINE',
    paymentStatus: 'PAID',
    paymentRef: 'UPI-RAZORPAY-882194',
    trackingActive: true,
    isSample: true,
    pharmacyAssignments: [{ pharmacy: SAMPLE_PHARMACIES[1] }],
    deliveryAssignments: [
      {
        partner: { id: 'rider-sanjay', name: 'Sanjay Kumar', phone: '+91 98401 44320', vehicle: 'Two-Wheeler (TN-07-CD-4921)' },
        locations: [{ latitude: 13.0033, longitude: 80.255, recordedAt: new Date().toISOString() }],
        status: 'ON_THE_WAY',
      },
    ],
    address: {
      id: 'addr-default',
      label: 'Home',
      receiverName: 'Priya Raman',
      receiverPhone: '9876543210',
      line1: '12, Gandhi Street',
      area: 'Adyar',
      city: 'Chennai',
      postalCode: '600020',
      isDefault: true,
    },
    items: [
      { id: 'it-trans-1', description: 'Cetirizine 10 mg', quantity: 2, availability: 'AVAILABLE' },
      { id: 'it-trans-2', description: 'Saline Nasal Spray 30 ml', quantity: 1, availability: 'AVAILABLE' },
    ],
    estimates: [
      {
        id: 'est-trans',
        version: 1,
        total: '131.00',
        deliveryFee: '25.00',
        taxAmount: '6.00',
        items: [
          { id: 'eti-1', description: 'Cetirizine 10 mg', quantity: 2, unitPrice: '28.00', lineTotal: '56.00', supplyStatus: 'Available to Supply' },
          { id: 'eti-2', description: 'Saline Nasal Spray 30 ml', quantity: 1, unitPrice: '75.00', lineTotal: '75.00', supplyStatus: 'Available to Supply' },
        ],
      },
    ],
    statusHistory: [
      { toStatus: 'APPROVED', createdAt: new Date(Date.now() - 9000000).toISOString() },
      { toStatus: 'PREPARING', createdAt: new Date(Date.now() - 7200000).toISOString(), note: 'Medicines packed and sealed in tamper-evident bag' },
      { toStatus: 'READY', createdAt: new Date(Date.now() - 3600000).toISOString(), note: 'Package handed over to delivery rider' },
      { toStatus: 'IN_DELIVERY', createdAt: new Date(Date.now() - 1800000).toISOString(), note: 'Rider Sanjay Kumar dispatched with express insulated box' },
    ],
  },
];

export const SAMPLE_NOTIFICATIONS: CustomerNotification[] = [
  {
    id: 'notif-1',
    type: 'ESTIMATE_READY',
    title: 'Estimate Ready for Approval',
    message: 'Apollo Pharmacy prepared price estimate for REQ-2026-088. 1 alternative medicine proposed for your decision.',
    createdAt: new Date(Date.now() - 1800000).toISOString(),
    orderId: 'sample-req-est',
    targetNav: 'orders',
  },
  {
    id: 'notif-2',
    type: 'DISPATCH',
    title: 'Out for Express Delivery',
    message: 'Your medicines for ORD-2026-048 are out for delivery with rider Sanjay Kumar. Expected in 15 mins.',
    createdAt: new Date(Date.now() - 1200000).toISOString(),
    orderId: 'sample-ord-transit',
    targetNav: 'orders',
  },
  {
    id: 'notif-3',
    type: 'CLARIFICATION',
    title: 'Prescription Clarification Required',
    message: 'Wellness Forever requested a clearer doctor signature for REQ-2026-079.',
    createdAt: new Date(Date.now() - 80000000).toISOString(),
    orderId: 'sample-req-clarify',
    targetNav: 'orders',
  },
  {
    id: 'notif-4',
    type: 'PROMO',
    title: 'Free Delivery on Generic Medicines',
    message: 'Enjoy zero delivery fees on verified generic alternative medicines this week across Adyar and Besant Nagar.',
    createdAt: new Date(Date.now() - 172800000).toISOString(),
    targetNav: 'orders',
  },
];
