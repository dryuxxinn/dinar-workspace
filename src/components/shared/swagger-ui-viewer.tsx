"use client";

import { useEffect, useRef, useState } from "react";
import "swagger-ui-dist/swagger-ui.css";
import "@/components/shared/swagger-theme.css";
import { ErrorBanner } from "@/components/ui/state-feedback";

interface SwaggerUiViewerProps {
  specUrl?: string;
}

export function SwaggerUiViewer({
  specUrl = "/api/openapi",
}: SwaggerUiViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const node = containerRef.current;

    async function mountSwagger() {
      try {
        const mod = await import("swagger-ui-dist/swagger-ui-es-bundle");
        const SwaggerUIBundle = mod.default;

        if (!active || !node) return;
        node.innerHTML = "";

        SwaggerUIBundle({
          domNode: node,
          url: specUrl,
          docExpansion: "list",
          defaultModelsExpandDepth: 0,
          filter: true,
          persistAuthorization: true,
          tryItOutEnabled: false,
          displayRequestDuration: true,
          requestInterceptor: (req) => {
            req.credentials = "include";
            return req;
          },
        });

        setLoading(false);
      } catch {
        if (active) {
          setErrorMsg(
            "Gagal memuat antarmuka Swagger UI. Muat ulang halaman untuk mencoba lagi."
          );
          setLoading(false);
        }
      }
    }

    void mountSwagger();

    return () => {
      active = false;
      if (node) {
        node.innerHTML = "";
      }
    };
  }, [specUrl]);

  if (errorMsg) {
    return <ErrorBanner title="Swagger UI gagal dimuat" message={errorMsg} />;
  }

  return (
    <div className="dinarkr-swagger-shell rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 sm:p-6">
      {loading && (
        <div
          role="status"
          className="py-12 text-center text-sm text-[var(--text-muted)]"
        >
          Memuat spesifikasi OpenAPI dan antarmuka Swagger UI...
        </div>
      )}
      <div ref={containerRef} />
    </div>
  );
}
