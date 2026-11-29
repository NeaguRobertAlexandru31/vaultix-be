import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import * as jwt from 'jsonwebtoken';
import jwksRsa from 'jwks-rsa';

import { IS_PUBLIC_KEY } from '../../decorators/public/public.decorator';

// Payload estratto dal JWT Cognito dopo la verifica.
// Il campo 'sub' è l'ID univoco dell'utente in Cognito — usato come FK nel DB.
export interface CognitoJwtPayload extends jwt.JwtPayload {
  sub: string;
  email: string;
  email_verified: boolean;
  'cognito:username'?: string;
}

// Estende la Request Express aggiungendo il payload JWT già verificato.
// Tutti i controller protetti possono usare req.user senza ri-validare il token.
export interface AuthenticatedRequest extends Request {
  user: CognitoJwtPayload;
}

// Il client JWKS scarica e mette in cache le chiavi pubbliche di Cognito.
// Le chiavi ruotano raramente — la cache evita una chiamata HTTP ad ogni request.
const jwksClient = jwksRsa({
  jwksUri: `https://cognito-idp.${process.env.AWS_COGNITO_REGION}.amazonaws.com/${process.env.AWS_COGNITO_USER_POOL_ID}/.well-known/jwks.json`,
  cache: true,
  rateLimit: true,
});

// Callback usata da jwt.verify per recuperare la chiave pubblica corretta.
// Il 'kid' nell'header del token identifica quale chiave del JWKS usare.
function getKey(header: jwt.JwtHeader, callback: jwt.SigningKeyCallback): void {
  jwksClient.getSigningKey(header.kid, (err: Error | null, key: jwksRsa.SigningKey | undefined) => {
    if (err) return callback(err);
    callback(null, key?.getPublicKey());
  });
}

// Guard globale — applicato a tutti gli endpoint tranne quelli con @Public().
// Flusso: estrae token → verifica firma RS256 + issuer → inietta payload in req.user.
@Injectable()
export class CognitoJwtGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    // Se l'endpoint ha il decoratore @Public(), salta la verifica JWT
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = this.extractToken(request);
    if (!token) throw new UnauthorizedException();

    // Il payload verificato viene iniettato nella request — disponibile nei controller via @Req()
    request.user = await this.verifyToken(token);
    return true;
  }

  private extractToken(request: Request): string | null {
    const auth = request.headers.authorization;
    if (!auth?.startsWith('Bearer ')) return null;
    return auth.slice(7); // rimuove "Bearer "
  }

  private verifyToken(token: string): Promise<CognitoJwtPayload> {
    const issuer = `https://cognito-idp.${process.env.AWS_COGNITO_REGION}.amazonaws.com/${process.env.AWS_COGNITO_USER_POOL_ID}`;

    return new Promise((resolve, reject) => {
      // Validazione issuer garantisce che il token venga dal nostro pool Cognito.
      // audience non viene validato qui perché idToken e accessToken Cognito usano claim diversi (aud vs client_id).
      jwt.verify(token, getKey, { algorithms: ['RS256'], issuer }, (err, decoded) => {
        if (err) return reject(new UnauthorizedException('Token non valido'));
        resolve(decoded as CognitoJwtPayload);
      });
    });
  }
}
