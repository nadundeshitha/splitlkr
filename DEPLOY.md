# Publishing SplitLKR Online + Enabling Live Cloud Sync (Free!)

Follow these 2 simple steps to put SplitLKR live on the internet so you and your roommates can install it on your phones and sync bills in real time.

---

## Step 1: Connect Free Supabase (Live Multi-User Sync)

1. Go to [supabase.com](https://supabase.com) and click **Start your project** (sign in with GitHub).
2. Click **New Project**, name it `splitlkr`, pick a region close to Sri Lanka (e.g., **Mumbai** or **Singapore**), and create it.
3. Wait ~1 minute for the database to start, then open **SQL Editor** in the left sidebar → click **New query**.
4. Open [`supabase/schema.sql`](./supabase/schema.sql) in this project, copy **all** of it, paste into the Supabase SQL Editor, and click **Run**.
   - You should see `Success. No rows returned`.
5. (Optional for fastest sign-ups) Go to **Authentication → Providers → Email** and turn **OFF** *"Confirm email"* if you want friends to sign up and join trips immediately without checking email.
6. Go to **Project Settings → API** and copy two values:
   - **Project URL** (`https://xxxxx.supabase.co`)
   - **anon public key** (`eyJ...`)

*(To test locally on your laptop, copy `.env.example` to `.env.local` and paste those two values in!)*

---

## Step 2: Publish Online for Free on Vercel

1. Push this folder to a new GitHub repository (e.g., `splitlkr`).
2. Go to [vercel.com](https://vercel.com), sign in with GitHub, and click **Add New → Project**.
3. Import your `splitlkr` repository.
4. Before clicking **Deploy**, expand **Environment Variables** and add:
   - `VITE_SUPABASE_URL` = your Supabase Project URL
   - `VITE_SUPABASE_ANON_KEY` = your Supabase anon public key
5. Click **Deploy**!

In ~30 seconds, Vercel gives you a live HTTPS URL (like `https://splitlkr.vercel.app`).

---

## Step 3: Install on Your Phone & Invite Roommates

1. Open your new `https://...vercel.app` link on your phone.
2. Tap **Install App** (Android/Chrome) or **Share → Add to Home Screen** (iPhone/Safari).
3. Tap **Cloud** in the top-right corner to create your free account.
4. Create a group (or click **Upload Local Groups**) → tap **Invite** → share the WhatsApp invite link with your roommates/friends!
