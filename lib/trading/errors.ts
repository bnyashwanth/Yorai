export class TradingServiceError extends Error {
  readonly code: string;

  constructor(message: string, code = "TRADING_OPERATION_FAILED") {
    super(message);
    this.name = "TradingServiceError";
    this.code = code;
  }
}
