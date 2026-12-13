// prisma/seed-roles.ts
import { ROLE_DEFINITIONS, getEffectivePermissions } from "../config/permissions";
import { db } from "./db";

/**
 * Reconcile the Role table against ROLE_DEFINITIONS.
 *
 * - Upserts by (roleName, orgId) so existing rows get their permissions
 *   updated to match the catalog.
 * - If orgId is passed, only touches that org's roles; otherwise
 *   touches the global (orgId: null) role set.
 */
export async function seedDefaultRoles(orgId?: string) {
  const scopedOrgId = orgId ?? null;

  for (const def of ROLE_DEFINITIONS) {
    const permissions = getEffectivePermissions(def.name);

    const existing = await db.role.findFirst({
      where: { roleName: def.name, orgId: scopedOrgId },
    });

    if (existing) {
      await db.role.update({
        where: { id: existing.id },
        data: {
          displayName: def.label,
          description: def.description,
          permissions,
          isSystem: true,
        },
      });
      console.log(`[seed] updated ${def.name} (${scopedOrgId ?? "global"})`);
    } else {
      try {
        await db.role.create({
          data: {
            roleName: def.name,
            displayName: def.label,
            description: def.description,
            permissions,
            isSystem: true,
            orgId: scopedOrgId,
          },
        });
        console.log(`[seed] created ${def.name} (${scopedOrgId ?? "global"})`);
      } catch (err: any) {
        if (err?.code === "P2002") {
          const conflict = await db.role.findFirst({
            where: { roleName: def.name },
          });
          if (conflict) {
            await db.role.update({
              where: { id: conflict.id },
              data: {
                displayName: def.label,
                description: def.description,
                permissions,
                isSystem: true,
              },
            });
            console.log(
              `[seed] ${def.name} exists under orgId=${conflict.orgId} — updated it in place. ` +
                `Consider adding @@unique([roleName, orgId]) to schema.`
            );
          } else {
            throw err;
          }
        } else {
          throw err;
        }
      }
    }
  }
}

async function main() {
  await seedDefaultRoles();
}

main()
  .catch((err) => {
    console.error("[seed] failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    if ("$disconnect" in db && typeof db.$disconnect === "function") {
      await db.$disconnect();
    }
  });