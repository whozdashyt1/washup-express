export class ApiError extends Error {
  status: number;
  code: string;
  missing?: number;

  constructor(status: number, code: string, extra?: { missing?: number }) {
    super(code);
    this.status = status;
    this.code = code;
    this.missing = extra?.missing;
  }
}
