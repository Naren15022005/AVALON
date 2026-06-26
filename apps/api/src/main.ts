import { NestFactory } from "@nestjs/core";
import { ValidationPipe } from "@nestjs/common";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { AppModule } from "./app.module";

async function bootstrap() {
  // rawBody: true conserva el cuerpo crudo (necesario para verificar la firma
  // HMAC del webhook del PSP sobre los bytes exactos recibidos).
  const app = await NestFactory.create(AppModule, { rawBody: true });

  app.use(helmet());
  app.use(cookieParser());

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  // CORS restringido por allowlist (env CORS_ORIGINS separado por comas).
  const allowlist = (
    process.env.CORS_ORIGINS ?? "http://localhost:3000"
  ).split(",").map((s) => s.trim());
  app.enableCors({
    origin: (origin, cb) => {
      // Permite herramientas sin origin (curl) y los orígenes de la allowlist.
      if (!origin || allowlist.includes(origin)) cb(null, true);
      else cb(new Error(`Origen no permitido: ${origin}`), false);
    },
    credentials: true,
  });

  app.setGlobalPrefix("api");

  const port = process.env.API_PORT ?? 3001;
  await app.listen(port);
  console.log(`🚀 Avalon API escuchando en http://localhost:${port}/api`);
}

bootstrap();
