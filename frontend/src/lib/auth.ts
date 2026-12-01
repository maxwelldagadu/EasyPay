import { betterAuth } from "better-auth";
import { nextCookies } from "better-auth/next-js";
import { Pool } from "pg";

if (!process.env.BETTER_AUTH_SECRET) {
  // Fail at startup rather than allowing session signing with an absent secret.
  throw new Error("BETTER_AUTH_SECRET is required");
}

if (!process.env.DATABASE_URL) {
  // Authentication cannot persist accounts or sessions without the shared PostgreSQL database.
  throw new Error("DATABASE_URL is required");
}

// Trust the configured database CA in production while keeping TLS certificate verification enabled.
const databaseSslCa = process.env.DATABASE_SSL_CA?.replace(/\\n/g, "\n");

// Better Auth owns identity and sessions, while PostgreSQL remains the shared Supabase data layer.
export const auth = betterAuth({
  appName: "EasyPay",
  secret: process.env.BETTER_AUTH_SECRET,
  baseURL: process.env.BETTER_AUTH_URL,
  database: new Pool({
    connectionString: process.env.DATABASE_URL,
    // Require certificate validation in production and allow local development without TLS.
    ssl:
      process.env.NODE_ENV === "production"
        ? { ca: databaseSslCa, rejectUnauthorized: true }
        : false,
  }),
  // Keep email/password registration and sign-in available without verification for now.
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: false,
  },
  // Enable Google sign-in using credentials supplied through server-only environment variables.
  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID ?? "",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
    },
  },
  // Ensure Better Auth session cookies are integrated with Next.js server actions and routes.
  plugins: [nextCookies()],
});

