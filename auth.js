import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import { FirestoreAdapter } from "@auth/firebase-adapter";
import { getAdminFirestore } from "@/lib/firebase/admin";

// Missing Admin credentials must not make every page fail at import time.
// Auth.js uses its JWT session mode until the Firestore adapter is available.
const adminFirestore = getAdminFirestore();
const adapter = adminFirestore ? FirestoreAdapter(adminFirestore) : undefined;

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [
    Google({
      clientId: process.env.AUTH_GOOGLE_ID,
      clientSecret: process.env.AUTH_GOOGLE_SECRET,
    }),
  ],
  ...(adapter ? { adapter } : {}),
  session: { strategy: adapter ? "database" : "jwt" },
  pages: {
    signIn: "/auth/login",
  },
  callbacks: {
    async signIn({ account }) {
      if (!adapter && account?.provider === "google") {
        return "/auth/login?setup=required";
      }
      return true;
    },
    async session({ session }) {
      return session;
    },
  },
});
