import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { db } from "@/lib/db";
import { esSocioAutorizado, sincronizarUsuarios } from "@/lib/socios";

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(db),
  providers: [Google],
  session: { strategy: "database" },
  pages: { signIn: "/login", error: "/login" },
  callbacks: {
    // Solo entran los correos de la variable SOCIOS
    async signIn({ user, account, profile }) {
      if (!esSocioAutorizado(user.email)) return false;
      const googleProfile = profile as { email_verified?: boolean } | undefined;
      if (account?.provider !== "google" || googleProfile?.email_verified !== true || !user.email) return false;

      await sincronizarUsuarios();
      const socio = await db.user.findUnique({ where: { email: user.email.toLowerCase() } });
      if (!socio) return false;

      // Guarda la foto y el nombre de Google para mostrarlos en la barra lateral.
      const g = profile as { picture?: string; name?: string } | undefined;
      if (g?.picture && g.picture !== socio.image) await db.user.update({ where: { id: socio.id }, data: { image: g.picture } });

      // En el primer acceso, asocia explícitamente el Google verificado al socio permitido.
      const cuenta = await db.account.findUnique({
        where: { provider_providerAccountId: { provider: account.provider, providerAccountId: account.providerAccountId } },
      });
      if (cuenta) return cuenta.userId === socio.id;
      await db.account.create({
        data: { userId: socio.id, provider: account.provider, providerAccountId: account.providerAccountId, type: account.type },
      });
      return true;
    },
    async session({ session, user }) {
      session.user.id = user.id;
      return session;
    },
  },
});

