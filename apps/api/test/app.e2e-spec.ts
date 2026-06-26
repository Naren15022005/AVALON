// E2E del flujo HTTP completo (auth, guards, throttle, dinero) contra la app
// real arrancada con supertest. Requiere PostgreSQL + Redis en marcha y el seed
// cargado (álbum "Avalon Origins"). Verifica la capa HTTP además de la lógica.

process.env.JWT_SECRET = process.env.JWT_SECRET ?? "e2e-secret-123456";
process.env.PSP_WEBHOOK_SECRET = process.env.PSP_WEBHOOK_SECRET ?? "dev-psp-secret";
process.env.DATABASE_URL =
  process.env.DATABASE_URL ??
  "postgresql://avalon:avalon@localhost:5432/avalon?schema=public";
process.env.REDIS_URL = process.env.REDIS_URL ?? "redis://localhost:6379";

import { INestApplication, ValidationPipe } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { createHmac, randomUUID } from "node:crypto";
import cookieParser from "cookie-parser";
import request from "supertest";
import { AppModule } from "../src/app.module";

describe("Avalon E2E (flujo HTTP)", () => {
  let app: INestApplication;
  let http: ReturnType<typeof request>;
  let token: string;
  const user = `e2e${Date.now()}`;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication({ rawBody: true });
    app.use(cookieParser());
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
    );
    app.setGlobalPrefix("api");
    await app.init();
    http = request(app.getHttpServer());
  }, 30000);

  afterAll(async () => {
    await app?.close();
  });

  it("registro devuelve token y crea wallet a 0", async () => {
    const res = await http
      .post("/api/auth/register")
      .send({ email: `${user}@x.io`, username: user, password: "supersecret1" })
      .expect(201);
    token = res.body.accessToken;
    expect(token).toBeDefined();
    expect(res.body.user.role).toBe("COLLECTOR");
  });

  it("rechaza acceso sin token (401)", async () => {
    await http.get("/api/wallet/balance").expect(401);
  });

  it("balance inicial en 0", async () => {
    const res = await http
      .get("/api/wallet/balance")
      .set("Authorization", `Bearer ${token}`)
      .expect(200);
    expect(res.body.gemasBalance).toBe(0);
  });

  it("compra de Gemas: solo se acreditan tras el webhook firmado", async () => {
    const checkout = await http
      .post("/api/payments/gemas/checkout")
      .set("Authorization", `Bearer ${token}`)
      .send({ gemasAmount: 1000 })
      .expect(201);

    // Antes del webhook: sigue en 0.
    const before = await http
      .get("/api/wallet/balance")
      .set("Authorization", `Bearer ${token}`);
    expect(before.body.gemasBalance).toBe(0);

    // Webhook con firma HMAC del cuerpo crudo.
    const body = JSON.stringify({
      reference: checkout.body.reference,
      pspTransactionId: `psp-${randomUUID()}`,
      status: "APPROVED",
    });
    const sig = createHmac("sha256", process.env.PSP_WEBHOOK_SECRET!)
      .update(body)
      .digest("hex");

    await http
      .post("/api/payments/webhook")
      .set("Content-Type", "application/json")
      .set("x-psp-signature", sig)
      .send(body)
      .expect(201);

    const after = await http
      .get("/api/wallet/balance")
      .set("Authorization", `Bearer ${token}`);
    expect(after.body.gemasBalance).toBe(1000);
  });

  it("webhook con firma inválida → 401", async () => {
    const body = JSON.stringify({ reference: "x", pspTransactionId: "y", status: "APPROVED" });
    await http
      .post("/api/payments/webhook")
      .set("Content-Type", "application/json")
      .set("x-psp-signature", "firma-mala")
      .send(body)
      .expect(401);
  });

  it("abre un sobre del álbum oficial (idempotente)", async () => {
    const albums = await http
      .get("/api/albums")
      .set("Authorization", `Bearer ${token}`)
      .expect(200);
    const album = albums.body.find((a: any) => a.title === "Avalon Origins");
    expect(album).toBeDefined();

    const packs = await http
      .get(`/api/albums/${album.id}/packs`)
      .set("Authorization", `Bearer ${token}`)
      .expect(200);
    const pack = packs.body[0];

    const key = randomUUID();
    const open = await http
      .post(`/api/packs/${pack.id}/open`)
      .set("Authorization", `Bearer ${token}`)
      .set("Idempotency-Key", key)
      .expect(201);
    expect(open.body.items).toHaveLength(pack.stickerCount);

    // Sin Idempotency-Key → 400.
    await http
      .post(`/api/packs/${pack.id}/open`)
      .set("Authorization", `Bearer ${token}`)
      .expect(400);
  });

  it("perfil refleja el logro de primer sobre", async () => {
    const res = await http
      .get(`/api/profiles/${user}`)
      .set("Authorization", `Bearer ${token}`)
      .expect(200);
    const firstPack = res.body.achievements.find((a: any) => a.id === "first_pack");
    expect(firstPack.unlocked).toBe(true);
  });
});
