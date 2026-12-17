import "dotenv/config";

export const isProduction = process.env.NODE_ENV === "production";
export const jwtSecret = process.env.JWT_SECRET || (isProduction ? "" : "dev-secret-change-me");
export const adminUsername = process.env.ADMIN_USERNAME || (isProduction ? "" : "admin");
export const adminPassword = process.env.ADMIN_PASSWORD || (isProduction ? "" : "ChangeMe123!");

if (isProduction) {
  if (jwtSecret.length < 32 || jwtSecret.startsWith("replace-")) {
    throw new Error("Production cần JWT_SECRET dài ít nhất 32 ký tự.");
  }
  if (!adminUsername || adminPassword.length < 12 || adminPassword.startsWith("replace-") || adminPassword === "ChangeMe123!") {
    throw new Error("Production cần ADMIN_USERNAME và ADMIN_PASSWORD riêng (ít nhất 12 ký tự).");
  }
}
