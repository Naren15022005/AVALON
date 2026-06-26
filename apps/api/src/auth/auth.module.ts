import { Module } from "@nestjs/common";
import { JwtModule } from "@nestjs/jwt";
import { PassportModule } from "@nestjs/passport";
import { WalletModule } from "../wallet/wallet.module";
import { AuthService } from "./auth.service";
import { AuthController } from "./auth.controller";
import { JwtStrategy } from "./jwt.strategy";
import { TokenService } from "./token.service";

@Module({
  imports: [
    WalletModule,
    PassportModule.register({ defaultStrategy: "jwt" }),
    JwtModule.registerAsync({
      useFactory: () => ({
        secret: process.env.JWT_SECRET,
        // Access token corto; la longevidad la da el refresh token rotatorio.
        signOptions: { expiresIn: process.env.JWT_EXPIRES_IN ?? "15m" },
      }),
    }),
  ],
  providers: [AuthService, JwtStrategy, TokenService],
  controllers: [AuthController],
  exports: [AuthService],
})
export class AuthModule {}
