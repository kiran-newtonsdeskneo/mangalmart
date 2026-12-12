# MangalMart Deployment & Troubleshooting Checklist

Use this checklist whenever deploying from GitHub (`main` → GitHub Pages) or updating the Android WebView APK so the deployed app behaves identically to the preview.

---

## 1. GitHub Actions Environment Secrets
This repository does **not** commit `.env` or `.env.local` (both are git-ignored in `.gitignore`). Production builds read all backend configuration from `import.meta.env.VITE_FIREBASE_*` via `src/config/appConfig.ts`.

1. Open your GitHub repository → **Settings** → **Secrets and variables** → **Actions** → **New repository secret**.
2. Add these exact secrets from your Firebase Web App config (**Firebase Console → Project Settings → Your apps**):
   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_AUTH_DOMAIN` (e.g. `<your-project-id>.firebaseapp.com`)
   - `VITE_FIREBASE_PROJECT_ID` (e.g. `<your-project-id>`)
   - `VITE_FIREBASE_STORAGE_BUCKET` (e.g. `<your-project-id>.firebasestorage.app`)
   - `VITE_FIREBASE_MESSAGING_SENDER_ID`
   - `VITE_FIREBASE_APP_ID`
   - `VITE_FIREBASE_DATABASE_ID` *(optional — leave unset unless you created a non-default named Firestore database)*
3. Verify your local `.env.local` (never committed) and GitHub Actions Secrets point to the **same** Firebase Project ID.
4. Re-run the **Deploy to GitHub Pages** workflow in **Actions** after adding/updating secrets.

---

## 2. Firebase Authentication Authorized Domains
Firebase Auth blocks sign-in or token refresh if the deployed origin is not authorized.

1. Open **Firebase Console** → **Authentication** → **Settings** → **Authorized domains**.
2. Click **Add domain** and add your GitHub Pages hostname:
   - `<your-github-username>.github.io`
   - Also add any custom domain if configured.
3. Verify **Email/Password** sign-in provider is enabled under **Authentication → Sign-in method**.

---

## 3. Firestore Security Rules (`firestore.rules`)
Pushing code to GitHub **only** deploys static files to GitHub Pages—it does **not** deploy Firestore rules. Update rules manually in **Firebase Console → Firestore Database → Rules** (or via Firebase CLI):

1. Ensure public storefront collections allow `read`:
   - `products` (`allow read: if true;`)
   - `categories` (`allow read: if true;`)
   - `settings/store` (`allow read: if true;`) — **Required** so `deliveryFee`, `freeDeliveryMin`, `minOrderValue`, and opening hours load before checkout.
   - `coupons` (`allow read: if true;`) — **Required** so Cart & Checkout coupon validation can read `coupons/{code}`.
2. Ensure `users/{uid}` allows the signed-in owner to read/write/delete their own profile:
   - `allow read, write, delete: if request.auth != null && request.auth.uid == uid;`
3. Ensure `orders/{orderDocId}` allows authenticated customers to create/read/cancel their own orders **including the unlock-deal & pricing fields**:
   - Required fields written by `CheckoutPage.tsx`:
     - `userId` (`== request.auth.uid`), `orderId`, `customerName`, `phone`, `customerEmail`
     - `fulfillmentType`, `deliveryMode`, `area`, `pinCode`, `address`
     - `paymentMethod`, `paymentStatus`, `items` (where each item may have `isDealItem: true`, `price: 0` or `1`, `unitPrice: 0` or `1`)
     - `pricing` (`{ itemsSubtotal, dealItemsTotal, discount, deliveryFee, total }`)
     - `subtotal`, `deliveryCharge`, `discount`, `couponCode`, `totalAmount` (`>= 0`, **do not require `> 0`** in rules in case a coupon/deal makes total ₹0 or ₹1)
     - `status` (`'Pending'`), `deliveryPin`, `createdAt`, `updatedAt`
   - Customer cancellation rule (`MyOrdersPage.tsx`): allow updating `status` from `'Pending'` to `'Cancelled'` (with `cancelReason`, `cancelledBy: 'customer'`, `updatedAt`) when `resource.data.userId == request.auth.uid`.
4. **Warning**: If your old Firestore rules reject `totalAmount == 0`, reject `items[].price == 0`, reject unknown keys (`pricing`, `deliveryMode`, `couponCode`), or block reading `settings/store` or `coupons`, checkout will fail with `permission-denied` (which is now surfaced explicitly in the Checkout error box and Diagnostics panel).

---

## 4. Required Firestore Documents & Fields

### A. Store Settings: `settings/store`
Create document `store` in collection `settings` with at least:
```json
{
  "storeName": "MangalMart (মঙ্গলমার্ট)",
  "storeAddress": "<your store address>",
  "deliveryAreas": ["<Area 1>", "<Area 2>"],
  "allowedPinCodes": ["735210"],
  "deliveryFee": 25,
  "freeDeliveryMin": 499,
  "minOrderValue": 0,
  "sameDayCutoffHour": 18,
  "openHour": 7,
  "closeHour": 21,
  "isClosed": false,
  "allowNextDayWhenClosed": true
}
```
- If `settings/store` does not exist or cannot be read, the app logs a `console.error` and displays a warning banner in Home, Cart, and Checkout instead of failing silently.

### B. Unlock Deal Products: `products/{productId}`
A product **only** behaves as an Unlock Deal if it has the `deal` map properly set (having `price: 0` alone is rejected as `"Price not set"`):
```json
{
  "name": "Sugar (1kg)",
  "category": "চাল ও ডাল",
  "variant": "1 kg",
  "price": 70,
  "mrp": 70,
  "stock": 25,
  "deal": {
    "enabled": true,
    "type": "unlock_item",
    "dealPrice": 1,
    "minCartValue": 299,
    "maxQtyPerOrder": 1,
    "stockLimit": 20
  }
}
```
- `deal.enabled` must be boolean `true`.
- `deal.type` must be `"unlock_item"` (or omitted).
- `deal.dealPrice` is `0` (for free gift) or a small price such as `1`.
- `deal.minCartValue` is checked against **regular (non-deal) items subtotal** only.
- Optional `deal.startsAt` and `deal.endsAt` (Firestore Timestamp or ISO date string) must include the current time; otherwise the deal is marked `not_started` or `expired`.

### C. Coupons: `coupons/{COUPON_CODE}` (Document ID = UPPERCASE code)
```json
{
  "title": "Welcome Offer",
  "type": "flat",
  "value": 30,
  "minOrder": 399,
  "maxDiscount": 30,
  "active": true
}
```

---

## 5. Firestore Indexes
- `MyOrdersPage.tsx` queries `orders` with `where('userId', '==', user.uid)` and sorts by `createdAt` on the client, so **no composite index is required** for current queries.
- If you later add `.orderBy('createdAt', 'desc')` to Firestore queries, deploy the composite index shown in the browser console error link (`failed-precondition`).

---

## 6. Cache Busting & Verifying the Live Deployed Build
GitHub Pages CDN, mobile browsers, and Android WebView APKs may cache an old `index.html` or JS bundle after deployment.

1. **Check the live build stamp**: Scroll to the bottom footer (or open the **More** tab on mobile) and confirm `Build: <7-char-commit-sha> · <ISO-timestamp>` matches your latest GitHub Actions run.
2. **Open the hidden Diagnostics Panel**:
   - Long-press the **MangalMart logo** in the header for ~700ms, **OR**
   - Append `?debug=1` to your deployed URL (e.g. `https://<user>.github.io/<repo>/?debug=1`).
3. Verify inside Diagnostics:
   - **Project ID** matches your Firebase project (never `(missing)`).
   - **Settings Doc** says `loaded` (not `missing` or `error`).
   - **Active Deals** count is `> 0`, and check each deal item's status (`UNLOCKED`, `Below threshold`, `Expired`, `Out of stock`, etc.).
   - Check **Last Order / Validation Error** if a test checkout failed.
4. **If an older build still appears on phone / Android APK**:
   - Hard-refresh in desktop/mobile browser (`Ctrl+Shift+R` or clear site data for `*.github.io`).
   - On Android WebView APK: ensure the WebView loads the URL with `LOAD_NO_CACHE` / clears WebView cache on app update, or clear App Cache in **Android Settings → Apps → MangalMart → Storage → Clear Cache**.
