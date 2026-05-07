import { db } from "../src/lib/db";
import { users } from "../src/lib/db/schema";
import bcrypt from "bcryptjs";
import { v4 as uuidv4 } from "uuid";

async function seed() {
  const email = "admin@admedia.com";
  const password = "admin123";
  const hashedPassword = await bcrypt.hash(password, 10);

  console.log("Creando usuario administrador...");

  try {
    await db.insert(users).values({
      id: uuidv4(),
      name: "Administrador AD Media",
      email,
      hashedPassword,
      role: "internal",
      locationId: "demo-location",
    });
    console.log("✅ Usuario creado con éxito:");
    console.log(`📧 Email: ${email}`);
    console.log(`🔑 Password: ${password}`);
  } catch (error) {
    console.error("❌ Error al crear usuario (tal vez ya existe):", error);
  }
}

seed();
