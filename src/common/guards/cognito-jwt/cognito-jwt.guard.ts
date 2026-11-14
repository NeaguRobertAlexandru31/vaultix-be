import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import * as jwt from 'jsonwebtoken';
import jwksRsa from 'jwks-rsa';

import { IS_PUBLIC_KEY } from '../../decorators/public/public.decorator';

export interface CognitoJwtPayload extends jwt.JwtPayload {
  sub: string;
  email: string;
  email_verified: boolean;
  'cognito:username'?: string;
}

export interface AuthenticatedRequest extends Request {
  user: CognitoJwtPayload;
}

const jwksClient = jwksRsa({
  jwksUri: `https://cognito-idp.${process.env.AWS_COGNITO_REGION}.amazonaws.com/${process.env.AWS_COGNITO_USER_POOL_ID}/.well-known/jwks.json`,
  cache: true,
  rateLimit: true,
});

function getKey(header: jwt.JwtHeader, callback: jwt.SigningKeyCallback): void {
  jwksClient.getSigningKey(header.kid, (err: Error | null, key: jwksRsa.SigningKey | undefined) => {
    if (err) return callback(err);
    callback(null, key?.getPublicKey());
  });
}

@Injectable()
export class CognitoJwtGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = this.extractToken(request);
    if (!token) throw new UnauthorizedException();

    request.user = await this.verifyToken(token);
    return true;
  }

  private extractToken(request: Request): string | null {
    const auth = request.headers.authorization;
    if (!auth?.startsWith('Bearer ')) return null;
    return auth.slice(7);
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
