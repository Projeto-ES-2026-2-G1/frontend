export type {
  ApiAccessTokenResponseDto,
  ApiAuthUserDto,
  ApiBankAccountDto,
  ApiCategoryDto,
  ApiCategoryType,
  ApiCompanyDto,
  ApiContext,
  ApiDashboardBalancesDto,
  ApiDashboardCategoryTotalDto,
  ApiDashboardDto,
  ApiDashboardMonthlyFlowDto,
  ApiDashboardPeriodDto,
  ApiDashboardRecentTransactionDto,
  ApiDashboardSummaryDto,
  ApiDashboardWithdrawalsDto,
  ApiExpenseDto,
  ApiExpenseRequest,
  ApiIncomeDto,
  ApiIncomeRequest,
  ApiTransactionType,
  ApiTransferDirection,
  ApiTransferDto,
  ApiUserRegistrationResponseDto,
} from '../api/contracts';

export interface ApiErrorResponse {
  message: string;
  statusCode: number;
  details?: Record<string, unknown>;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
}
