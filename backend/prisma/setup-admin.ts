import "dotenv/config";
import { bootstrapInitialAdmin } from "../src/modules/auth/services/setup.service";

/**
 * CLI bootstrap script for deployment:
 *   COMPANY_NAME="Acme Systems Pvt Ltd" \
 *   COMPANY_CODE="ACME" \
 *   ADMIN_NAME="Jane Doe" \
 *   ADMIN_EMAIL="admin@company.com" \
 *   ADMIN_PASSWORD="..." \
 *   npm run setup:admin
 */
async function main() {
  const companyName = process.env.COMPANY_NAME?.trim();
  const companyCode = process.env.COMPANY_CODE?.trim() ?? "ENT-HRMS";
  const adminName = process.env.ADMIN_NAME?.trim();
  const adminEmail = process.env.ADMIN_EMAIL?.trim();
  const adminPassword = process.env.ADMIN_PASSWORD;

  if (!companyName || !adminName || !adminEmail || !adminPassword) {
    console.error(
      "Missing required environment variables: COMPANY_NAME, ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD"
    );
    process.exit(1);
  }

  const result = await bootstrapInitialAdmin(
    {
      setupToken: "cli-bootstrap",
      companyName,
      companyCode,
      adminName,
      adminEmail,
      adminPassword,
    },
    { skipTokenCheck: true }
  );

  console.log(
    `Bootstrap complete: Company="${result.companyName}", Admin="${result.adminUser.email}"`
  );
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(
      "Bootstrap failed:",
      error instanceof Error ? error.message : error
    );
    process.exit(1);
  });
