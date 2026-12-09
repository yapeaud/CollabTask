import "dotenv/config";

import bcrypt from "bcryptjs";
import { PrismaClient, type ProjectRole, type Role } from "../app/generated/prisma/client.ts";
import { PrismaPg } from "@prisma/adapter-pg";

const adapter = new PrismaPg({
    connectionString: process.env.DATABASE_URL!,
});

const prisma = new PrismaClient({
    adapter,
});

// Mot de passe commun aux comptes de démonstration (développement uniquement)
const SEED_PASSWORD = process.env.SEED_PASSWORD || "Password123!";

// Identifiant fixe : relancer le seed ne crée pas de doublon
const DEMO_PROJECT_ID = "00000000-0000-4000-8000-000000000001";

// Un compte par rôle, pour tester les permissions
const users: Array<{ email: string; name: string; role: Role; projectRole?: ProjectRole }> = [
    { email: "admin@collabtask.local", name: "Admin", role: "ADMIN" },
    { email: "alice@collabtask.local", name: "Alice", role: "USER", projectRole: "OWNER" },
    { email: "marc@collabtask.local", name: "Marc", role: "USER", projectRole: "MANAGER" },
    { email: "bob@collabtask.local", name: "Bob", role: "USER", projectRole: "MEMBER" },
    { email: "chloe@collabtask.local", name: "Chloé", role: "USER", projectRole: "VIEWER" },
];

async function main() {
    const passwordHash = await bcrypt.hash(SEED_PASSWORD, 12);

    // Utilisateurs (email vérifié pour pouvoir tester directement)
    const created = new Map<string, string>();
    for (const user of users) {
        const { id } = await prisma.user.upsert({
            where: { email: user.email },
            update: {},
            create: {
                email: user.email,
                name: user.name,
                role: user.role,
                passwordHash,
                emailVerifiedAt: new Date(),
            },
        });
        created.set(user.email, id);
    }

    // Projet de démonstration
    await prisma.project.upsert({
        where: { id: DEMO_PROJECT_ID },
        update: {},
        create: {
            id: DEMO_PROJECT_ID,
            name: "Projet de démonstration",
            description: "Projet créé par le seed pour tester les rôles",
        },
    });

    // Membres du projet avec leur rôle
    for (const user of users) {
        if (!user.projectRole) continue;
        const userId = created.get(user.email)!;
        await prisma.projectMember.upsert({
            where: { projectId_userId: { projectId: DEMO_PROJECT_ID, userId } },
            update: { role: user.projectRole },
            create: { projectId: DEMO_PROJECT_ID, userId, role: user.projectRole },
        });
    }

    // Tâches (créées une seule fois)
    const taskCount = await prisma.task.count({ where: { projectId: DEMO_PROJECT_ID } });
    if (taskCount === 0) {
        const alice = created.get("alice@collabtask.local")!;
        const bob = created.get("bob@collabtask.local")!;
        await prisma.task.createMany({
            data: [
                { title: "Rédiger le cahier des charges", projectId: DEMO_PROJECT_ID, creatorId: alice, assigneeId: alice },
                { title: "Maquetter le tableau de bord", projectId: DEMO_PROJECT_ID, creatorId: alice, assigneeId: bob },
                { title: "Configurer la CI", projectId: DEMO_PROJECT_ID, creatorId: bob },
            ],
        });
    }

    console.log("Seed exécuté avec succès !");
    console.log(`Comptes : ${users.map((u) => u.email).join(", ")}`);
    console.log(`Mot de passe : ${SEED_PASSWORD}`);
}

main()
    .catch((error) => {
        console.error("Erreur lors du seed :", error);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
