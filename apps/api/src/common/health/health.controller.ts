import { Controller, Get } from "@nestjs/common";

/**
 * Endpoint de salud para comprobar que la API está viva (usado por Docker/Nginx).
 */
@Controller("health")
export class HealthController {
  @Get()
  check() {
    return { status: "ok", service: "avalon-api", timestamp: new Date().toISOString() };
  }
}
