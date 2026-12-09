import { PrismaClient } from "../generated/prisma/client.js";
import { PrismaPg } from "@prisma/adapter-pg";

function createPrismaClient() {
    const adapter = new PrismaPg({
        connectionString: process.env.DATABASE_URL!,
    });

    return new PrismaClient({
        adapter,
        // Le hash du mot de passe n'est jamais renvoyé par défaut.
        // Pour le lire (connexion), le demander explicitement :
        // prisma.user.findUnique({ where: { email }, omit: { passwordHash: false } })
        omit: {
            user: { passwordHash: true },
        },
    });
}

type AppPrismaClient = ReturnType<typeof createPrismaClient>;

// Réutilise la même instance en développement (rechargements de tsx watch)
const globalForPrisma = globalThis as unknown as {
    prisma?: AppPrismaClient;
};

const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

export default prisma;
