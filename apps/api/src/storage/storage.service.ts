import {
  BadRequestException,
  Injectable,
  Logger,
  OnModuleInit,
} from "@nestjs/common";
import {
  CreateBucketCommand,
  GetObjectCommand,
  HeadBucketCommand,
  PutBucketPolicyCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { createPresignedPost } from "@aws-sdk/s3-presigned-post";
import { randomUUID } from "node:crypto";

/** Tamaño máximo de imagen permitido (5 MB). */
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

/**
 * Servicio de almacenamiento S3-compatible (MinIO en local, R2 en prod).
 * Genera presigned URLs para que el cliente suba imágenes directamente al
 * storage sin pasar por la API. Las URLs públicas se construyen con S3_PUBLIC_URL.
 */
@Injectable()
export class StorageService implements OnModuleInit {
  private readonly logger = new Logger(StorageService.name);
  private readonly client: S3Client;
  private readonly bucket: string;
  private readonly publicUrl: string;

  constructor() {
    this.bucket = process.env.S3_BUCKET ?? "avalon";
    this.publicUrl =
      process.env.S3_PUBLIC_URL ?? "http://localhost:9000/avalon";
    this.client = new S3Client({
      endpoint: process.env.S3_ENDPOINT ?? "http://localhost:9000",
      region: process.env.S3_REGION ?? "us-east-1",
      forcePathStyle: true, // requerido por MinIO
      credentials: {
        accessKeyId: process.env.S3_ACCESS_KEY_ID ?? "minioadmin",
        secretAccessKey: process.env.S3_SECRET_ACCESS_KEY ?? "minioadmin",
      },
    });
  }

  /** Garantiza que el bucket existe y es de lectura pública (para mostrar imágenes). */
  async onModuleInit() {
    try {
      await this.client.send(new HeadBucketCommand({ Bucket: this.bucket }));
    } catch {
      try {
        await this.client.send(
          new CreateBucketCommand({ Bucket: this.bucket }),
        );
        await this.client.send(
          new PutBucketPolicyCommand({
            Bucket: this.bucket,
            Policy: JSON.stringify({
              Version: "2012-10-17",
              Statement: [
                {
                  Effect: "Allow",
                  Principal: { AWS: ["*"] },
                  Action: ["s3:GetObject"],
                  Resource: [`arn:aws:s3:::${this.bucket}/*`],
                },
              ],
            }),
          }),
        );
        this.logger.log(`Bucket "${this.bucket}" creado (lectura pública).`);
      } catch (e) {
        this.logger.warn(
          `No se pudo inicializar el bucket "${this.bucket}": ${(e as Error).message}`,
        );
      }
    }
  }

  /**
   * Genera un presigned POST con políticas que el storage hace cumplir:
   *   - tamaño máximo (content-length-range),
   *   - el content-type debe empezar por "image/".
   * Devuelve los campos del formulario + la URL pública final.
   */
  async presignUpload(
    contentType: string,
    folder = "stickers",
  ): Promise<{
    uploadUrl: string;
    fields: Record<string, string>;
    publicUrl: string;
    key: string;
  }> {
    const ext = this.extFromContentType(contentType);
    const key = `${folder}/${randomUUID()}${ext}`;

    const { url, fields } = await createPresignedPost(this.client, {
      Bucket: this.bucket,
      Key: key,
      Conditions: [
        ["content-length-range", 1, MAX_IMAGE_BYTES],
        ["starts-with", "$Content-Type", "image/"],
      ],
      Fields: { "Content-Type": contentType },
      Expires: 300,
    });

    return { uploadUrl: url, fields, publicUrl: `${this.publicUrl}/${key}`, key };
  }

  /**
   * Verifica por MAGIC BYTES que un objeto ya subido es realmente una imagen
   * (no se fía del content-type declarado por el cliente). Lee los primeros
   * bytes vía range GET. Solo valida objetos de NUESTRO bucket público.
   */
  async assertIsImage(publicUrlOrKey: string): Promise<void> {
    const key = publicUrlOrKey.startsWith(this.publicUrl)
      ? publicUrlOrKey.slice(this.publicUrl.length + 1)
      : publicUrlOrKey;

    let head: Buffer;
    try {
      const res = await this.client.send(
        new GetObjectCommand({
          Bucket: this.bucket,
          Key: key,
          Range: "bytes=0-11",
        }),
      );
      head = Buffer.from(await res.Body!.transformToByteArray());
    } catch {
      throw new BadRequestException("No se pudo leer la imagen subida");
    }

    if (!this.isImageMagic(head)) {
      throw new BadRequestException(
        "El archivo subido no es una imagen válida (PNG/JPEG/WebP/GIF)",
      );
    }
  }

  /** Comprueba la firma binaria de PNG/JPEG/WebP/GIF. */
  private isImageMagic(b: Buffer): boolean {
    if (b.length < 4) return false;
    const png = b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;
    const jpg = b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
    const gif = b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x38;
    const webp =
      b.length >= 12 &&
      b.toString("ascii", 0, 4) === "RIFF" &&
      b.toString("ascii", 8, 12) === "WEBP";
    return png || jpg || gif || webp;
  }

  private extFromContentType(contentType: string): string {
    const map: Record<string, string> = {
      "image/png": ".png",
      "image/jpeg": ".jpg",
      "image/webp": ".webp",
      "image/gif": ".gif",
    };
    return map[contentType] ?? "";
  }
}
