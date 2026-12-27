interface AmbientePages {
  API_ADOCOES: Fetcher;
}

export const onRequest: PagesFunction<AmbientePages> = async ({ request, env }) => {
  return env.API_ADOCOES.fetch(request);
};
