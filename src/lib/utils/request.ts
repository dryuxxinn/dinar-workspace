export function searchParamsToRecord(
  searchParams: URLSearchParams
): Record<string, string | undefined> {
  const result: Record<string, string | undefined> = {};
  searchParams.forEach((value, key) => {
    const trimmed = value.trim();
    if (trimmed.length > 0) {
      result[key] = trimmed;
    }
  });
  return result;
}

export async function readOptionalJsonBody(request: Request): Promise<unknown> {
  const text = await request.text();
  if (!text.trim()) {
    return {};
  }
  return JSON.parse(text);
}
