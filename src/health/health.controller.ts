import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { getVercelOidcToken } from '@vercel/oidc';
import { PostgresService } from '../infrastructure/postgres/postgres.service';

@Controller('health')
export class HealthController {
  constructor(private readonly db: PostgresService) {}

  @Get()
  getHealth(): { status: string; service: string; version: string } {
    return {
      status: 'ok',
      service: 'marka-zion-ai-core',
      version: '0.1.0',
    };
  }

  @Get('live')
  getLive(): { status: 'ok' } {
    return { status: 'ok' };
  }

  @Get('ready')
  async getReady(): Promise<{ status: 'ready' }> {
    if (process.env.NODE_ENV === 'production') {
      if (!process.env.DATABASE_URL?.trim()) {
        throw new ServiceUnavailableException('Database is not configured');
      }

      if (!process.env.AI_CORE_API_KEY?.trim()) {
        throw new ServiceUnavailableException('AI Core authentication is not configured');
      }

      if (!process.env.AI_CONTEXT_SIGNING_SECRET?.trim()) {
        throw new ServiceUnavailableException('AI context signing is not configured');
      }

      if (!process.env.AI_ALLOWED_CONTEXT_ISSUERS?.trim()) {
        throw new ServiceUnavailableException('AI trusted context issuers are not configured');
      }

      const provider = process.env.AI_PROVIDER?.trim() || 'vercel-ai-gateway';
      const model = process.env.AI_MODEL?.trim();
      if (!model) {
        throw new ServiceUnavailableException('AI model is not configured');
      }

      if (provider === 'cloudflare-workers-ai') {
        if (!process.env.CLOUDFLARE_API_TOKEN?.trim() ||
            !/^[a-f0-9]{32}$/i.test(process.env.CLOUDFLARE_ACCOUNT_ID?.trim() ?? '')) {
          throw new ServiceUnavailableException('Cloudflare Workers AI credentials are not configured');
        }
      } else if (provider === 'openai-compatible') {
        if (!process.env.AI_INFERENCE_BASE_URL?.trim() ||
            !process.env.AI_INFERENCE_API_KEY?.trim()) {
          throw new ServiceUnavailableException('OpenAI-compatible inference credentials are not configured');
        }
      } else if (provider === 'vercel-ai-gateway') {
        let hasGatewayAuth =
          Boolean(process.env.AI_GATEWAY_API_KEY?.trim()) ||
          Boolean(process.env.VERCEL_OIDC_TOKEN?.trim());

        // Vercel Functions expose OIDC at request time, not reliably in process.env.
        if (!hasGatewayAuth && process.env.VERCEL) {
          try {
            hasGatewayAuth = Boolean(await getVercelOidcToken());
          } catch {
            hasGatewayAuth = false;
          }
        }

        if (!hasGatewayAuth) {
          throw new ServiceUnavailableException('AI Gateway authentication is not configured');
        }
      } else {
        throw new ServiceUnavailableException('Unsupported AI provider configuration');
      }
    }

    if (process.env.DATABASE_URL) {
      try {
        await this.db.query('SELECT 1');
      } catch {
        throw new ServiceUnavailableException('Database is unavailable');
      }
    }

    return { status: 'ready' };
  }
}
