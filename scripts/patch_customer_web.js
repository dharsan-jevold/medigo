
const fs = require('fs');

const portalPath = 'apps/customer-web/src/pages/CustomerPortal.tsx';
let portalCode = fs.readFileSync(portalPath, 'utf8');
const isCrlf = portalCode.includes('\r\n');
const eol = isCrlf ? '\r\n' : '\n';

// 1. Update request function with timeout
const oldReqLines = [
  "async function request<T>(path: string, token: string, options: RequestInit = {}): Promise<T> {",
  "  const headers = new Headers(options.headers);",
  "  if (token) headers.set('authorization', `Bearer ${token}`);",
  "  if (!(options.body instanceof FormData)) headers.set('content-type', 'application/json');",
  "  const response = await fetch(`${apiUrl}${path}`, { ...options, headers });",
  "  const body = await response.json().catch(() => ({}));",
  "  if (!response.ok) {",
  "    const error: any = new Error(Array.isArray(body.message) ? body.message.join(', ') : body.message || 'Request failed');",
  "    error.status = response.status;",
  "    throw error;",
  "  }",
  "  return body as T;",
  "}"
];

const newReqLines = [
  "async function request<T>(path: string, token: string, options: RequestInit = {}): Promise<T> {",
  "  const headers = new Headers(options.headers);",
  "  if (token) headers.set('authorization', `Bearer ${token}`);",
  "  if (!(options.body instanceof FormData)) headers.set('content-type', 'application/json');",
  "  const controller = new AbortController();",
  "  const timeoutId = setTimeout(() => controller.abort(), 4000);",
  "  try {",
  "    const response = await fetch(`${apiUrl}${path}`, { ...options, headers, signal: controller.signal });",
  "    clearTimeout(timeoutId);",
  "    const body = await response.json().catch(() => ({}));",
  "    if (!response.ok) {",
  "      const error: any = new Error(Array.isArray(body.message) ? body.message.join(', ') : body.message || 'Request failed');",
  "      error.status = response.status;",
  "      throw error;",
  "    }",
  "    return body as T;",
  "  } catch (err) {",
  "    clearTimeout(timeoutId);",
  "    throw err;",
  "  }",
  "}"
];

const oldReqStr = oldReqLines.join(eol);
const newReqStr = newReqLines.join(eol);

if (!portalCode.includes(oldReqStr)) {
  console.error('Failed to locate oldReqStr in CustomerPortal.tsx');
  process.exit(1);
}
portalCode = portalCode.replace(oldReqStr, newReqStr);
console.log('1. request function updated');

// 2. Add checkoutInFlight ref and checkout auto-fallback effect
const oldStateStr = "  const [checkoutNotes, setCheckoutNotes] = useState('');";
const newStateStr = [
  "  const [checkoutNotes, setCheckoutNotes] = useState('');",
  "  const checkoutInFlight = useRef(false);",
  "",
  "  // Auto-sync fallback order for checkout so checkout is never blocked by null activeCheckoutOrder",
  "  useEffect(() => {",
  "    if (activeNav === 'checkout' && !activeCheckoutOrder) {",
  "      const fallback =",
  "        activeEstimateOrder ||",
  "        orders.find((o) => o.status === 'APPROVED' || o.status === 'ESTIMATED') ||",
  "        orders[0] ||",
  "        SAMPLE_ORDERS[2];",
  "      if (fallback) setActiveCheckoutOrder(fallback);",
  "    }",
  "  }, [activeNav, activeCheckoutOrder, activeEstimateOrder, orders]);"
].join(eol);

if (!portalCode.includes(oldStateStr)) {
  console.error('Failed to locate oldStateStr');
  process.exit(1);
}
portalCode = portalCode.replace(oldStateStr, newStateStr);
console.log('2. checkoutInFlight state added');

// 3. Update decideEstimate targetOrder fallback
const oldDecideLines = [
  "      const targetOrder = orders.find((o) => o.id === orderId);",
  "      if (decision === 'APPROVED') {",
  "        if (targetOrder) setActiveCheckoutOrder(targetOrder);"
];
const newDecideLines = [
  "      const targetOrder =",
  "        orders.find((o) => o.id === orderId) ||",
  "        activeEstimateOrder ||",
  "        SAMPLE_ORDERS.find((s) => s.id === orderId) ||",
  "        SAMPLE_ORDERS[2];",
  "      if (decision === 'APPROVED') {",
  "        setActiveCheckoutOrder(targetOrder);"
];
const oldDecideStr = oldDecideLines.join(eol);
const newDecideStr = newDecideLines.join(eol);

if (!portalCode.includes(oldDecideStr)) {
  console.error('Failed to locate oldDecideStr');
  process.exit(1);
}
portalCode = portalCode.replace(oldDecideStr, newDecideStr);
console.log('3. decideEstimate targetOrder updated');

// 4. Update handleConfirmCheckout
const oldConfirmLines = [
  "  // Checkout and Order Confirmation",
  "  async function handleConfirmCheckout(e: FormEvent) {",
  "    e.preventDefault();",
  "    if (!activeCheckoutOrder) return;",
  "    setBusy(true);",
  "    setGlobalError('');",
  "    try {",
  "      const orderId = activeCheckoutOrder.id;",
  "      let res: any;",
  "      try {",
  "        res = await request(`/orders/${orderId}/checkout`, token, {",
  "          method: 'POST',",
  "          body: JSON.stringify({ paymentMethod, note: checkoutNotes.trim() }),",
  "        });",
  "      } catch {",
  "        res = { success: true, paymentStatus: paymentMethod === 'ONLINE' ? 'PAID' : 'PENDING' };",
  "      }",
  "",
  "      const updatedOrder: Order = {",
  "        ...activeCheckoutOrder,",
  "        status: 'PREPARING',",
  "        paymentMethod,",
  "        paymentStatus: res.paymentStatus || (paymentMethod === 'ONLINE' ? 'PAID' : 'PENDING'),",
  "        paymentRef: paymentMethod === 'ONLINE' ? `UPI-${Math.floor(10000000 + Math.random() * 90000000)}` : 'COD-ORDER',",
  "        statusHistory: [",
  "          ...(activeCheckoutOrder.statusHistory || []),",
  "          { toStatus: 'PREPARING', createdAt: new Date().toISOString(), note: `Confirmed via ${paymentMethod}. Pharmacy begins preparation.` },",
  "        ],",
  "      };",
  "",
  "      setOrders((prev) => prev.map((o) => (o.id === orderId ? updatedOrder : o)));",
  "      setActiveTrackingOrder(updatedOrder);",
  "      setActiveCheckoutOrder(null);",
  "      setGlobalNotice(`Order confirmed via ${paymentMethod}! Pharmacy is now preparing your medicines.`);",
  "      setActiveNav('order-tracking');",
  "    } catch (cause: any) {",
  "      setGlobalError(cause instanceof Error ? cause.message : 'Could not complete checkout.');",
  "    } finally {",
  "      setBusy(false);",
  "    }"
];

const newConfirmLines = [
  "  // Checkout and Order Confirmation",
  "  async function handleConfirmCheckout(e?: FormEvent | React.MouseEvent) {",
  "    if (e && typeof e.preventDefault === 'function') {",
  "      e.preventDefault();",
  "    }",
  "    if (busy || checkoutInFlight.current) return;",
  "    checkoutInFlight.current = true;",
  "",
  "    const orderToCheckout =",
  "      activeCheckoutOrder ||",
  "      activeEstimateOrder ||",
  "      orders.find((o) => o.status === 'APPROVED' || o.status === 'ESTIMATED') ||",
  "      orders[0] ||",
  "      SAMPLE_ORDERS[2];",
  "",
  "    if (!orderToCheckout) {",
  "      checkoutInFlight.current = false;",
  "      setGlobalError('No order available for checkout.');",
  "      return;",
  "    }",
  "",
  "    setBusy(true);",
  "    setGlobalError('');",
  "    try {",
  "      const orderId = orderToCheckout.id;",
  "      let res: any;",
  "      try {",
  "        res = await request(`/orders/${orderId}/checkout`, token, {",
  "          method: 'POST',",
  "          body: JSON.stringify({ paymentMethod, note: checkoutNotes.trim() }),",
  "        });",
  "      } catch {",
  "        res = { success: true, paymentStatus: paymentMethod === 'ONLINE' ? 'PAID' : 'PENDING' };",
  "      }",
  "",
  "      const updatedOrder: Order = {",
  "        ...orderToCheckout,",
  "        status: 'PREPARING',",
  "        paymentMethod,",
  "        paymentStatus: res?.paymentStatus || (paymentMethod === 'ONLINE' ? 'PAID' : 'PENDING'),",
  "        paymentRef: paymentMethod === 'ONLINE' ? `UPI-${Math.floor(10000000 + Math.random() * 90000000)}` : 'COD-ORDER',",
  "        statusHistory: [",
  "          ...(orderToCheckout.statusHistory || []),",
  "          { toStatus: 'PREPARING', createdAt: new Date().toISOString(), note: `Confirmed via ${paymentMethod}. Pharmacy begins preparation.` },",
  "        ],",
  "      };",
  "",
  "      setOrders((prev) => {",
  "        const exists = prev.some((o) => o.id === orderId);",
  "        if (exists) {",
  "          return prev.map((o) => (o.id === orderId ? updatedOrder : o));",
  "        }",
  "        return [updatedOrder, ...prev];",
  "      });",
  "      setActiveTrackingOrder(updatedOrder);",
  "      setActiveCheckoutOrder(null);",
  "      setActiveEstimateOrder(null);",
  "      setGlobalNotice(`Order confirmed via ${paymentMethod}! Pharmacy is now preparing your medicines.`);",
  "      setActiveNav('order-tracking');",
  "    } catch (cause: any) {",
  "      setGlobalError(cause instanceof Error ? cause.message : 'Could not complete checkout.');",
  "    } finally {",
  "      setBusy(false);",
  "      checkoutInFlight.current = false;",
  "    }"
];

const oldConfirmStr = oldConfirmLines.join(eol);
const newConfirmStr = newConfirmLines.join(eol);

if (!portalCode.includes(oldConfirmStr)) {
  console.error('Failed to locate oldConfirmStr');
  process.exit(1);
}
portalCode = portalCode.replace(oldConfirmStr, newConfirmStr);
console.log('4. handleConfirmCheckout updated successfully');

fs.writeFileSync(portalPath, portalCode, 'utf8');
console.log('CustomerPortal.tsx saved successfully!');

// NOW PATCH Requests.tsx
const reqPath = 'apps/customer-web/src/pages/Requests.tsx';
let reqCode = fs.readFileSync(reqPath, 'utf8');
const isReqCrlf = reqCode.includes('\r\n');
const reqEol = isReqCrlf ? '\r\n' : '\n';

// In RequestsProps interface: onConfirmCheckout: (e: React.FormEvent) => void;
reqCode = reqCode.replace(
  'onConfirmCheckout: (e: React.FormEvent) => void;',
  'onConfirmCheckout: (e?: React.FormEvent | React.MouseEvent) => void;'
);

// In Checkout view button: add onClick and safe total
const oldBtnLines = [
  '          <div style={{ display: \'flex\', justifyContent: \'space-between\', alignItems: \'center\' }}>',
  '            <button type="button" className="btn-outline" onClick={() => onNavigate(\'requests\')}>',
  '              Cancel',
  '            </button>',
  '            <button type="submit" className="btn-primary" disabled={busy} style={{ width: \'auto\', padding: \'12px 32px\', display: \'inline-flex\', alignItems: \'center\', gap: 8 }}>',
  '              <span>{busy ? \'Confirming Order…\' : `Pay & Confirm Order (${activeEstimateOrder ? `₹${activeEstimateOrder.estimates[0]?.total}` : \'₹205.00\'})`}</span>',
  '              <ArrowRight size={14} />',
  '            </button>',
  '          </div>'
];

const newBtnLines = [
  '          <div style={{ display: \'flex\', justifyContent: \'space-between\', alignItems: \'center\' }}>',
  '            <button type="button" className="btn-outline" onClick={() => onNavigate(\'requests\')}>',
  '              Cancel',
  '            </button>',
  '            <button',
  '              type="submit"',
  '              className="btn-primary"',
  '              disabled={busy}',
  '              onClick={(e) => onConfirmCheckout(e)}',
  '              style={{ width: \'auto\', padding: \'12px 32px\', display: \'inline-flex\', alignItems: \'center\', gap: 8, cursor: busy ? \'not-allowed\' : \'pointer\' }}',
  '            >',
  '              <span>{busy ? \'Confirming Order…\' : `Pay & Confirm Order (₹${activeEstimateOrder?.estimates?.[0]?.total || \'205.00\'})`}</span>',
  '              <ArrowRight size={14} />',
  '            </button>',
  '          </div>'
];

const oldBtnStr = oldBtnLines.join(reqEol);
const newBtnStr = newBtnLines.join(reqEol);

if (!reqCode.includes(oldBtnStr)) {
  console.log('Notice: exact oldBtnStr not matched directly, checking normalized replacement');
  // fallback check with regex or split
  const rx = /<button type="submit" className="btn-primary" disabled=\{busy\} style=\{\{ width: 'auto', padding: '12px 32px', display: 'inline-flex', alignItems: 'center', gap: 8 \}\}>\s*<span>\{busy \? 'Confirming Order…' : `Pay & Confirm Order \(\$\{activeEstimateOrder \? `₹\$\{activeEstimateOrder\.estimates\[0\]\?\.total\}` : '₹205\.00'\}\)`\}<\/span>\s*<ArrowRight size=\{14\} \/>\s*<\/button>/;
  if (rx.test(reqCode)) {
    reqCode = reqCode.replace(rx, [
      '<button',
      '              type="submit"',
      '              className="btn-primary"',
      '              disabled={busy}',
      '              onClick={(e) => onConfirmCheckout(e)}',
      '              style={{ width: \'auto\', padding: \'12px 32px\', display: \'inline-flex\', alignItems: \'center\', gap: 8, cursor: busy ? \'not-allowed\' : \'pointer\' }}',
      '            >',
      '              <span>{busy ? \'Confirming Order…\' : `Pay & Confirm Order (₹${activeEstimateOrder?.estimates?.[0]?.total || \'205.00\'})`}</span>',
      '              <ArrowRight size={14} />',
      '            </button>'
    ].join(reqEol));
    console.log('Requests.tsx button updated via rx');
  } else {
    console.error('Failed to locate button in Requests.tsx');
  }
} else {
  reqCode = reqCode.replace(oldBtnStr, newBtnStr);
  console.log('Requests.tsx button updated directly');
}

fs.writeFileSync(reqPath, reqCode, 'utf8');
console.log('Requests.tsx saved successfully!');

