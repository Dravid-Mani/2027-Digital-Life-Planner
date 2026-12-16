import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Request } from 'express';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
const CSRF_EXEMPT_PATHS = new Set([
  '/api/v1/auth/login',
  '/api/v1/auth/register',
  '/api/v1/auth/refresh',
]);

@Injectable()
export class CsrfOriginGuard implements CanActivate {
  constructor(private readonly configService: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<Request>();
    if (SAFE_METHODS.has(req.method.toUpperCase())) {
      return true;
    }

    // Check Origin / Referer on all state-changing requests when present
    const allowedOrigin = this.configService.get<string>('FRONTEND_ORIGIN');
    const origin = req.headers.origin;
    const referer = req.headers.referer;

    if (allowedOrigin) {
      if (origin && origin !== allowedOrigin) {
        throw new ForbiddenException('Invalid request origin');
      }
      if (!origin && referer && !referer.startsWith(allowedOrigin)) {
        throw new ForbiddenException('Invalid request referer');
      }
    }

    // Double-submit CSRF token check for authenticated cookie-backed mutations
    const reqPath = req.path || req.originalUrl?.split('?')[0] || '';
    if (CSRF_EXEMPT_PATHS.has(reqPath)) {
      return true;
    }

    const hasSessionCookie = Boolean(req.cookies?.access_token);
    if (!hasSessionCookie) {
      return true;
    }

    const csrfCookie = req.cookies?.csrf_token as string | undefined;
    const csrfHeader = req.headers['x-csrf-token'] as string | undefined;

    if (!csrfCookie || !csrfHeader || csrfCookie !== csrfHeader) {
      throw new ForbiddenException('CSRF token mismatch');
    }

    return true;
  }
}
