export function falhar(status: number, erro: string): never {
  throw Response.json(
    { erro },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}
export function responder(valor: unknown) {
  return Response.json(valor, {
    headers: { "Cache-Control": "private, no-store" },
  });
}
