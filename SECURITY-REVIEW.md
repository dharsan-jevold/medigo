# Security Review Summary

Date: 2026-11-08
Repository: `dharsan-jevold/medigo`

## Executive summary

This review examined the application API, mobile configuration, and auth flow for security weaknesses. The highest-risk issues are in the order payment flow and authorization checks that allow a customer or delivery partner to bypass expected controls. There are also risks around stale authentication tokens after account recovery and insecure cleartext HTTP traffic in Android mobile builds.

## Findings

| # | Severity | File | Lines | Vulnerability | Confidence |
|---|----------|------|-------|---------------|------------|
| 1 | 🔴 CRITICAL | apps/api/src/app.controller.ts | 2237-2255, 2504-2525 | Customer can self-mark an order as paid without provider verification, enabling fraud and improper order progression | 10/10 |
| 2 | 🟠 HIGH | apps/api/src/app.controller.ts | 1874-1876, 2752-2755 | Delivery access checks allow expired or withdrawn offers to remain valid, exposing order addresses and details to unauthorized partners | 9/10 |
| 3 | 🟡 MEDIUM | apps/api/src/app.controller.ts | 648, 668-675; apps/api/src/auth.ts | Password reset does not invalidate prior JWTs, leaving old admin sessions usable after password recovery | 8/10 |
| 4 | 🟡 MEDIUM | apps/mobile/customer/plugins/withApiNetworkSecurity.js | 17, 45-48 | Android builds permit cleartext HTTP traffic for the API host, exposing bearer tokens and order data in transit | 8/10 |
| 5 | 🟡 MEDIUM | apps/mobile/delivery/plugins/withApiNetworkSecurity.js | 17, 45-48 | Android builds permit cleartext HTTP traffic for the API host, exposing bearer tokens and order data in transit | 8/10 |

## Detailed notes

### 1) Payment verification bypass

The API exposes a `verify-payment` flow that accepts client-supplied payment data and updates the order state without verifying with the actual payment provider. This allows an authenticated customer to mark their own order as paid and advance the order toward preparation. The separate checkout logic also accepts a client-selected `paymentMethod` and can set the order to `PAID` without a valid provider confirmation.

Impact:
- Fraudulent order completion
- Payment bypass and financial loss
- Potential invalid fulfillment of unpaid orders

Recommended remediation:
- Require payment provider webhook validation or server-to-server verification before setting `paymentStatus` to `PAID`
- Treat all amount, reference, and payment-method inputs from clients as untrusted
- Restrict the endpoint to admin or payment service workflows rather than customer self-service

### 2) Delivery access control flaw

The access check for delivery order details relies on whether any historical assignment exists for the delivery partner instead of whether that assignment is currently active and valid. Expired or withdrawn offers remain treated as authorization, and the returned order payload includes address details that should be limited to current assigned tasks.

Impact:
- Unauthorized access to delivery addresses and order details
- Escalation of access after offer expiry
- Exposure of sensitive location data

Recommended remediation:
- Check for an active and current assignment at the moment of access
- Revoke or deny access when an offer is expired/withdrawn
- Return the minimal set of fields required by the delivery role

### 3) Password reset does not revoke JWTs

Admin password reset updates the password hash but does not rotate or invalidate issued JWTs. Because the JWT guard only checks token validity and an account status flag, a previously stolen token can continue to work after the password has changed.

Impact:
- Account takeover persists after recovery
- Long-lived stolen tokens remain valid after admin resets
- Reduced assurance in password-change workflows

Recommended remediation:
- Introduce a token version or session revocation check tied to password changes
- Invalidate all active admin sessions when the password is reset
- Consider a shorter admin JWT lifetime and refresh rotation strategy

### 4) Android cleartext HTTP traffic

The Android network security plugin config allows `http:` API URLs and sets `cleartextTrafficPermitted="true"` for the configured host. This permits sensitive bearer tokens, order details, and customer data to travel over plaintext HTTP in production environments.

Impact:
- Credential theft via network interception
- Exposure of personal and order data in transit
- Higher likelihood of man-in-the-middle attacks

Recommended remediation:
- Require `https://` for production API endpoints
- Disable cleartext traffic unless an explicit local dev profile is used
- Fail builds or startup when an insecure API URL is configured in production

## Overall risk assessment

Overall, the most serious risks are:
- Payment fraud and order manipulation
- Broken access controls for delivery orders
- Long-lived active admin sessions after password recovery
- Insecure plaintext mobile network configuration

These findings should be treated as high-priority remediation items before broader production rollout or exposure to customer traffic.
