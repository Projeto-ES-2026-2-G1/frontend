import { type } from 'arktype';
import { apiClient, isMockApiMode, type ApiRequestConfig } from '@shared/api';
import { HomeStatusSchema, type HomeStatus } from './home.schemas';

const ApiHealthSchema = type({
  status: 'string',
});

/**
 * Consulta o status da API em `GET /api/health` (ou retorna mock local quando configurado).
 */
export async function getHomeStatus(): Promise<HomeStatus> {
  if (isMockApiMode()) {
    return HomeStatusSchema({
      appName: 'SimpliMEI',
      version: '1.0.0',
      status: 'healthy',
    }) as HomeStatus;
  }

  const config: ApiRequestConfig = { skipAuth: true };
  const response = await apiClient.get('/api/health', config);
  const parsed = ApiHealthSchema(response.data);
  const isUp =
    !(parsed instanceof type.errors) &&
    parsed.status.trim().toUpperCase() === 'UP';

  return HomeStatusSchema({
    appName: 'SimpliMEI',
    version: '1.0.0',
    status: isUp ? 'healthy' : 'maintenance',
  }) as HomeStatus;
}
