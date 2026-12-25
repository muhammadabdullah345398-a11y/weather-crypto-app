import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { getDb } from "@/lib/db";
import { accounts, sessions, users, verifications } from "@/lib/db/schema";
let instance: ReturnType<typeof betterAuth> | undefined;
export function getAuth() {
 if (instance) return instance!;
 const secret=process.env.BETTER_AUTH_SECRET; const baseURL=process.env.BETTER_AUTH_URL || "http://localhost:3000";
 if(!secret) throw new Error("BETTER_AUTH_SECRET must be configured in the environment.");
 const trustedOrigins=process.env.NODE_ENV==="production"?[baseURL]:[...new Set([baseURL,"http://localhost:3000","http://127.0.0.1:3000","http://192.168.0.104:3000"])];
 instance=betterAuth({secret,baseURL,database:drizzleAdapter(getDb(),{provider:"mysql",schema:{user:users,session:sessions,account:accounts,verification:verifications}}),emailAndPassword:{enabled:true,requireEmailVerification:false,minPasswordLength:12,maxPasswordLength:128},session:{expiresIn:60*60*24*14,updateAge:60*60*24},advanced:{useSecureCookies:process.env.NODE_ENV==="production"},trustedOrigins}) as unknown as ReturnType<typeof betterAuth>;
 return instance!;
}
