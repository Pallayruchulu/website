# Pallay Ruchulu — Online Store, Owner Dashboard & Staff Tracking

A customer website for ordering fresh batters, chapati and poori; a private owner dashboard; and private phone pages for stall staff.
It is hosted on **Vercel**, with data in **Supabase** (Postgres database plus a private photo store).

```
public/            web pages (store, /admin dashboard, /staff/<link> staff page)
api/index.js       Vercel serverless entry → lib/handler.js
lib/               API: store, orders, stock, staff, salary & expenses
supabase/schema.sql  database tables, stock-safe functions, security, starting products
server.js          local test server (same API)
```

## One-time setup

### 1. Supabase (database)
1. Open your project → **SQL Editor** → **New query**.
2. Paste the whole of [`supabase/schema.sql`](supabase/schema.sql) → **Run**. It creates the tables, the five products, a private `selfies` photo bucket, and locks every table so only the server can access it.
3. Go to **Project Settings → API Keys** and copy the **service_role** (secret) key. Keep it private: never put it in the website code, GitHub or chat.

### 2. Vercel (website hosting)
1. https://vercel.com/new → **Import** the GitHub repo `Pallayruchulu/website`.
2. Framework preset: **Other**. No build command needed.
3. **Environment Variables** — add:
   | Name | Value |
   |---|---|
   | `SUPABASE_URL` | `https://zmztnugzactvhydlnxfe.supabase.co` |
   | `SUPABASE_SERVICE_ROLE_KEY` | the service_role key from step 1.3 |
   | `ADMIN_PASSWORD` | a strong owner password |
4. **Deploy**. Every later `git push` to `main` redeploys automatically.

The site is served over HTTPS, which phones require for staff GPS check-in.

### 3. WhatsApp order alerts (every 10 minutes)
New online orders are collected and sent to the owner's WhatsApp as **one list every 10 minutes**, only when there are new orders. The list includes name, phone, address, a map pin and a one-tap **✅ Confirm to customer** link. One tap opens WhatsApp to the customer with "order received, we will deliver …" already typed.

1. **Get a free CallMeBot key** (sends only to your own number): on the owner's phone, save **+34 644 66 32 62** in contacts, then send it the WhatsApp message `I allow callmebot to send me messages`. It replies with your **apikey**. If that number has changed, check https://www.callmebot.com/blog/free-api-whatsapp-messages/.
2. In **Vercel → Settings → Environment Variables**, add:
   | Name | Value |
   |---|---|
   | `CALLMEBOT_APIKEY` | the apikey from step 1 |
   | `CRON_SECRET` | any long random text (the same value goes in step 3) |
   | `OWNER_WHATSAPP` | optional: number to alert, e.g. `917993508884` (defaults to Settings → WhatsApp) |

   Then redeploy.
3. In **Supabase → SQL Editor**, open [`supabase/002_order_alerts.sql`](supabase/002_order_alerts.sql). Replace `YOUR-SITE.vercel.app` with your live address and `PASTE-CRON-SECRET` with your `CRON_SECRET`, then **Run**. Don't commit the filled-in copy.
4. Check: Dashboard → **Orders** shows "✅ New orders are sent to … every 10 minutes". **🔔 Send new orders to my WhatsApp now** sends the list immediately.

Note: order details (names, phones, addresses) pass through CallMeBot to reach WhatsApp. To send confirmations to customers **automatically**, you'd need the official WhatsApp Business API from Meta, which needs a separate number, business verification, approved message templates and has a per-message cost.

### 4. Delivery area
Dashboard → **Settings → Delivery area**: stand inside the shop, tap **Use my current location**, and save. Customers who share their location farther than the radius (default 5 km) are asked to choose shop pickup.

## Run locally (optional)
```bash
npm install
cp .env.example .env     # fill in the 3 values (this file is git-ignored)
npm start                # http://localhost:3000  and  /admin
```
Local runs use the **same Supabase database** as the live site.

## Features

**Customer website**: home page (`/`) with the opening animation, story, reviews, order tracking and shop details, plus one **Order now** button that opens the ordering page (`/order`). The ordering page works like a food-delivery app: menu with ADD/steppers, a basket panel (computer) or bottom bar (phone), then Basket → Details → Order received. Cash on delivery, optional location pin, 5 km delivery area.

**Owner dashboard** (`/admin`)
- **Overview**: packets sold today/this month, sales ₹, stock in hand, orders to deliver, 14-day chart, per-product table, low-stock alerts
- **Orders**: status flow New → Packing → Out for delivery → Delivered; cancelling returns stock; call/WhatsApp customer; new-order sound
- **Stock**: daily production, waste/expired, corrections, full history
- **Shop sale**: tap-to-bill counter for walk-in customers
- **Staff & stalls**: see below
- **Salary & expenses**: salary/advance/bonus, rent, raw material, packaging etc., monthly profit estimate
- **Products / Settings / Export to Excel (CSV)**

**Staff at stalls**
1. Dashboard → Staff & stalls → add person → **Send on WhatsApp** (private link; **New link** cancels the old one).
2. Set the stall location once ("Use my current location" while standing at the stall).
3. Staff: **Check in** = selfie + GPS, **Check out** = GPS. Location is taken **only** at these two moments, never in between.
4. You: live status (at stall / away X km / not in / checked out), latest selfie, **🔔 Ask for a selfie now** (selfie only, no GPS), messages, tasks with done/pending, attendance and hours, and stall sales.

Tell your staff that a selfie and location are recorded at check-in/check-out.

## Security notes
- Customers' browsers never talk to Supabase directly. All data goes through the server using the service_role key, and every table has Row Level Security on with no public access.
- Owner login uses a signed, HttpOnly cookie. Changing `ADMIN_PASSWORD` in Vercel logs everyone out.
- Selfies are in a private bucket and are shown to the owner only through links that expire after 10 minutes.
