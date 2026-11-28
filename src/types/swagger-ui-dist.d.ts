declare module "swagger-ui-dist/swagger-ui-es-bundle" {
  interface SwaggerUIOptions {
    domNode?: HTMLElement | null;
    dom_id?: string;
    url?: string;
    spec?: Record<string, unknown>;
    docExpansion?: "list" | "full" | "none";
    defaultModelsExpandDepth?: number;
    filter?: boolean | string;
    persistAuthorization?: boolean;
    tryItOutEnabled?: boolean;
    displayRequestDuration?: boolean;
    requestInterceptor?: (request: {
      url: string;
      method: string;
      headers: Record<string, string>;
      credentials?: RequestCredentials;
      body?: unknown;
    }) => unknown;
  }

  function SwaggerUIBundle(options: SwaggerUIOptions): unknown;
  export default SwaggerUIBundle;
}

declare module "swagger-ui-dist/swagger-ui.css";
