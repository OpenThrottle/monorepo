/**
 * @description A non-2xx GitHub REST response, carrying the status so a caller can treat 404 as
 * "absent".
 * @public
 */
export class GitHubRequestError extends Error {
  readonly status: number;

  constructor(method: string, path: string, status: number, body: string) {
    super(
      `GitHub ${method} ${path} failed with ${status}: ${body.slice(0, 300)}`,
    );
    this.name = 'GitHubRequestError';
    this.status = status;
  }
}
